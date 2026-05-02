import { render } from '@react-email/render';
import { OtpVerificationEmail } from './templates/otp-verification.js';
import { WelcomeCustomerEmail } from './templates/welcome-customer.js';
import { WelcomeOwnerEmail } from './templates/welcome-owner.js';
import { VerificationApprovedEmail } from './templates/verification-approved.js';
import { VerificationRejectedEmail } from './templates/verification-rejected.js';
import { VerificationRevisionEmail } from './templates/verification-revision.js';

export async function renderOtpEmail({ otp, name }) {
  return render(OtpVerificationEmail({ otp, name }));
}

export async function renderWelcomeCustomerEmail({ name, webUrl }) {
  return render(WelcomeCustomerEmail({ name, webUrl }));
}

export async function renderWelcomeOwnerEmail({ name, ownerUrl }) {
  return render(WelcomeOwnerEmail({ name, ownerUrl }));
}

export async function renderVerificationApprovedEmail({ name, ownerUrl }) {
  return render(VerificationApprovedEmail({ name, ownerUrl }));
}

export async function renderVerificationRejectedEmail({ name, adminNote }) {
  return render(VerificationRejectedEmail({ name, adminNote }));
}

export async function renderVerificationRevisionEmail({ name, adminNote, ownerUrl }) {
  return render(VerificationRevisionEmail({ name, adminNote, ownerUrl }));
}
