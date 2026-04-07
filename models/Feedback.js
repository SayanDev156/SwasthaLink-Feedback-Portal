const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
  {
    reviewerName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    reviewerRole: {
      type: String,
      required: true,
      enum: ["Judge", "Mentor", "Teacher", "Investor", "Student"],
    },
    overallRating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    innovationRating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    impactRating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    uxRating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    technicalRating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    additionalComments: {
      type: String,
      trim: true,
      maxlength: 1200,
      default: "",
    },
    consentToShowcase: {
      type: Boolean,
      default: false,
    },
    submittedByName: {
      type: String,
      trim: true,
      default: "",
    },
    submittedByEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    googleSub: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
    collection: "judge_feedbacks",
  }
);

module.exports = mongoose.model("Feedback", feedbackSchema);
