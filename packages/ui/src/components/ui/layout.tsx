import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";

import { cn } from "@repo/ui/lib/utils";

// Layout primitives. Apps use these instead of raw div, span and main.

const gapVariants = {
	0: "gap-0",
	1: "gap-1",
	2: "gap-2",
	3: "gap-3",
	4: "gap-4",
	6: "gap-6",
	8: "gap-8",
} as const;

const stackVariants = cva("flex flex-col", {
	variants: {
		gap: gapVariants,
		align: {
			start: "items-start",
			center: "items-center",
			end: "items-end",
			stretch: "items-stretch",
		},
	},
	defaultVariants: {
		gap: 4,
		align: "stretch",
	},
});

export interface StackProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof stackVariants> {}

export const Stack = React.forwardRef<HTMLDivElement, StackProps>(
	({ gap, align, className, ...props }, ref) => (
		<div
			ref={ref}
			className={cn(stackVariants({ gap, align }), className)}
			{...props}
		/>
	),
);
Stack.displayName = "Stack";

const rowVariants = cva("flex flex-row", {
	variants: {
		gap: gapVariants,
		align: {
			start: "items-start",
			center: "items-center",
			end: "items-end",
			stretch: "items-stretch",
		},
		justify: {
			start: "justify-start",
			center: "justify-center",
			end: "justify-end",
			between: "justify-between",
		},
		wrap: {
			true: "flex-wrap",
			false: "flex-nowrap",
		},
	},
	defaultVariants: {
		gap: 2,
		align: "center",
		wrap: false,
	},
});

export interface RowProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof rowVariants> {}

export const Row = React.forwardRef<HTMLDivElement, RowProps>(
	({ gap, align, justify, wrap, className, ...props }, ref) => (
		<div
			ref={ref}
			className={cn(rowVariants({ gap, align, justify, wrap }), className)}
			{...props}
		/>
	),
);
Row.displayName = "Row";

const pageContainerVariants = cva("mx-auto w-full p-6", {
	variants: {
		width: {
			narrow: "max-w-2xl",
			default: "max-w-5xl",
			wide: "max-w-7xl",
		},
	},
	defaultVariants: {
		width: "default",
	},
});

export interface PageContainerProps
	extends React.HTMLAttributes<HTMLElement>,
		VariantProps<typeof pageContainerVariants> {}

// Renders the page's <main> landmark with a centered, max-width container.
export const PageContainer = React.forwardRef<HTMLElement, PageContainerProps>(
	({ width, className, ...props }, ref) => (
		<main
			ref={ref}
			className={cn(pageContainerVariants({ width }), className)}
			{...props}
		/>
	),
);
PageContainer.displayName = "PageContainer";
