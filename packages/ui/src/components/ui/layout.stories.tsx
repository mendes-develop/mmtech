import type { Meta, StoryObj } from "@storybook/react";
import { PageContainer, Row, Stack } from "./layout";

const meta = {
	title: "Design System/Layout",
	tags: ["autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const StackVertical: Story = {
	render: () => (
		<Stack gap={3} className="max-w-sm">
			<div className="rounded border p-2">First</div>
			<div className="rounded border p-2">Second</div>
			<div className="rounded border p-2">Third</div>
		</Stack>
	),
};

export const RowWithJustify: Story = {
	render: () => (
		<Row justify="between" className="max-w-md">
			<span className="text-sm">Logged in</span>
			<span className="text-sm">Sign out</span>
		</Row>
	),
};

export const PageShell: Story = {
	render: () => (
		<PageContainer width="narrow">
			<p className="text-sm">Page content goes here.</p>
		</PageContainer>
	),
};
