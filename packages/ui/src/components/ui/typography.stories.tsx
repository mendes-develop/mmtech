import type { Meta, StoryObj } from "@storybook/react";
import { Heading } from "./typography";
import { Text } from "./typography";
import { List, ListItem } from "./typography";

const meta = {
	title: "Design System/Typography",
	tags: ["autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Headings: Story = {
	render: () => (
		<div className="space-y-2">
			<Heading level={1}>Heading level 1</Heading>
			<Heading level={2}>Heading level 2</Heading>
			<Heading level={3}>Heading level 3</Heading>
			<Heading level={4}>Heading level 4</Heading>
		</div>
	),
};

export const Texts: Story = {
	render: () => (
		<div className="max-w-md space-y-2">
			<Text variant="lead">Lead text for an introduction.</Text>
			<Text>Body text for normal paragraphs.</Text>
			<Text variant="muted">Muted text for secondary information.</Text>
			<Text variant="small">Small text for labels.</Text>
		</div>
	),
};

export const Lists: Story = {
	render: () => (
		<List>
			<ListItem>First item</ListItem>
			<ListItem>Second item</ListItem>
			<ListItem>Third item</ListItem>
		</List>
	),
};

export const InlineSpan: Story = {
	render: () => (
		<Text as="span" variant="small">
			Inline text rendered as a span.
		</Text>
	),
};
