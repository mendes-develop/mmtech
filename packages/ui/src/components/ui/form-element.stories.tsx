import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./button";
import { FormElement } from "./form-element";
import { Input } from "./input";
import { Label } from "./label";

const meta = {
	title: "Design System/FormElement",
	component: FormElement,
	tags: ["autodocs"],
} satisfies Meta<typeof FormElement>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PlainForm: Story = {
	render: () => (
		<FormElement
			className="max-w-sm space-y-3"
			onSubmit={(e) => e.preventDefault()}
		>
			<div className="space-y-1">
				<Label htmlFor="email">Email</Label>
				<Input id="email" type="email" />
			</div>
			<Button type="submit">Submit</Button>
		</FormElement>
	),
};
