export type { RenderedEmail } from "./render";
export {
	renderWelcome,
	welcomeSchema,
	type WelcomeInput,
} from "./templates/welcome";
export {
	renderResetPassword,
	resetPasswordSchema,
	type ResetPasswordInput,
} from "./templates/resetPassword";
export {
	renderSignUpInvite,
	signUpInviteSchema,
	type SignUpInviteInput,
} from "./templates/signUpInvite";
export {
	renderLoginCode,
	loginCodeSchema,
	type LoginCodeInput,
} from "./templates/loginCode";
export {
	renderLoginLink,
	loginLinkSchema,
	type LoginLinkInput,
} from "./templates/loginLink";
