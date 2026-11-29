import {
	Body,
	Button,
	Container,
	Head,
	Hr,
	Html,
	Preview,
	Section,
	Text,
} from "@react-email/components";
import type { ReactNode } from "react";

// Plain layout: no logos, no images, no external fonts or URLs.
export function Layout({
	preview,
	children,
}: {
	preview: string;
	children: ReactNode;
}) {
	return (
		<Html>
			<Head />
			<Preview>{preview}</Preview>
			<Body style={body}>
				<Container style={container}>
					<Section>{children}</Section>
				</Container>
			</Body>
		</Html>
	);
}

export function Paragraph({ children }: { children: ReactNode }) {
	return <Text style={paragraph}>{children}</Text>;
}

export function ActionButton({
	href,
	children,
}: {
	href: string;
	children: ReactNode;
}) {
	return (
		<Button href={href} style={button}>
			{children}
		</Button>
	);
}

export function Footnote({ children }: { children: ReactNode }) {
	return (
		<>
			<Hr style={hr} />
			<Text style={footnote}>{children}</Text>
		</>
	);
}

const body = { backgroundColor: "#f6f9fc", fontFamily: "Arial, sans-serif" };
const container = {
	backgroundColor: "#ffffff",
	margin: "0 auto",
	padding: "24px 32px",
	maxWidth: "560px",
};
const paragraph = {
	color: "#333333",
	fontSize: "16px",
	lineHeight: "24px",
	margin: "12px 0",
};
const button = {
	backgroundColor: "#111111",
	borderRadius: "6px",
	color: "#ffffff",
	fontSize: "16px",
	fontWeight: "bold" as const,
	padding: "12px 20px",
	textDecoration: "none",
};
const hr = { borderColor: "#e6ebf1", margin: "24px 0 12px" };
const footnote = { color: "#8898aa", fontSize: "12px", lineHeight: "18px" };
