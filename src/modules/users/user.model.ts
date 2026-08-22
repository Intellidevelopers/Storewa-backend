import { Schema, model, Document } from "mongoose";

export interface IUser extends Document {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  passwordHash: string;
  avatar?: string;
  emailVerified: boolean;
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  lastLoginAt?: Date;
  // Email verification OTP (argon2-hashed, 15-min TTL)
  emailVerificationCode?: string;
  emailVerificationExpiresAt?: Date;
  // Password reset token (hex token, hashed, 1-hr TTL)
  passwordResetToken?: string;
  passwordResetExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, sparse: true, unique: true },
    passwordHash: { type: String, required: true },
    avatar: String,
    emailVerified: { type: Boolean, default: false },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED", "DELETED"], default: "ACTIVE" },
    lastLoginAt: Date,
    // Email OTP for verification flow
    emailVerificationCode: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    // Password reset token
    passwordResetToken: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
  },
  { timestamps: true }
);

export const User = model<IUser>("User", userSchema);
