import type { Meta, StoryObj } from "@storybook/react";
import { Box, HStack, PageContainer, Section, VStack } from "./layout";

const meta = {
	title: "Design System/Layout",
	tags: ["autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const VerticalStack: Story = {
	render: () => (
		<VStack gap={3} className="max-w-sm">
			<Box className="rounded border p-2">First</Box>
			<Box className="rounded border p-2">Second</Box>
			<Box className="rounded border p-2">Third</Box>
		</VStack>
	),
};

export const HorizontalStack: Story = {
	render: () => (
		<HStack justify="between" className="max-w-md">
			<span className="text-sm">Logged in</span>
			<span className="text-sm">Sign out</span>
		</HStack>
	),
};

export const SectionBlock: Story = {
	render: () => (
		<Section>
			<Box className="rounded border p-2">Grouped content</Box>
		</Section>
	),
};

export const PageShell: Story = {
	render: () => (
		<PageContainer width="narrow">
			<Box className="text-sm">Page content goes here.</Box>
		</PageContainer>
	),
};
