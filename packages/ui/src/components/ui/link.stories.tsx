import type { Meta, StoryObj } from "@storybook/react";
import { Link } from "./link";

const meta = {
	title: "Design System/Link",
	component: Link,
	tags: ["autodocs"],
} satisfies Meta<typeof Link>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: {
		href: "#",
		children: "Go to dashboard",
		variant: "default",
	},
};

export const Muted: Story = {
	args: {
		href: "#",
		children: "Back to home",
		variant: "muted",
	},
};
