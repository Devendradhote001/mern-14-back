const { log } = require("console");
const PaymentModel = require("../models/payment.model");
const razorpayInstance = require("../services/payment.service");
const crypto = require("crypto");

const createOrder = async (req, res) => {
  try {
    const { amount, currency, user_id, product_id } = req.body;
    console.log(amount, currency, user_id, product_id);

    const options = {
      amount: amount * 100,
      currency: currency,
      receipt: `receipt_${Date.now() * Math.random()}`,
    };

    const order = await razorpayInstance.orders.create(options);

    if (!order)
      return res.status(400).json({ message: "Order generation failed" });

    const payment = await PaymentModel.create({
      amount: amount,
      currency: currency,
      order_id: order.id,
      product_id,
      user: user_id,
      status: "PENDING",
    });

    return res.status(201).json({
      message: "order created successfully",
      order: payment,
      razorpay_key: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.log("error dekh--->", error);
    return res.status(500).json({
      message: "Internal server error",
      error: error,
    });
  }
};

const verifyPayment = async (req, res) => {
  try {
    let { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;

    const sign = razorpay_order_id + razorpay_payment_id;

    const expectedSignature = crypto
      .createHmac("sha256", razorpay_signature)
      .update(sign.toString())
      .digest("hex");
    console.log(expectedSignature);

    if (expectedSignature === process.env.RAZORPAY_SECRET_KEY) {
      await PaymentModel.findOneAndUpdate(
        { razorpay_order_id },
        {
          status: "SUCCESS",
          payment_id: razorpay_payment_id,
          signature: razorpay_signature,
        }
      );

      return res.status(200).json({
        message: "Payment verification successfull",
      });
    } else {
      await PaymentModel.findOneAndUpdate(
        { razorpay_order_id },
        {
          status: "FAILED",
          payment_id: razorpay_payment_id,
        }
      );

      return res.status(400).json({
        message: "Payment verification Failed",
      });
    }
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
      error: error,
    });
  }
};

module.exports = {
  createOrder,
  verifyPayment,
};
