import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";

import { cn } from "@repo/ui/lib/utils";

// Layout primitives. Apps use these instead of raw div, span, section and main.

const gapVariants = {
	0: "gap-0",
	1: "gap-1",
	2: "gap-2",
	3: "gap-3",
	4: "gap-4",
	6: "gap-6",
	8: "gap-8",
} as const;

// Box: a plain container with no styles. Use it when no other layout fits.
export const Box = React.forwardRef<
	HTMLDivElement,
	React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
	<div ref={ref} className={cn(className)} {...props} />
));
Box.displayName = "Box";

const vStackVariants = cva("flex flex-col", {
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

export interface VStackProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof vStackVariants> {}

// VStack: vertical flex column with a gap.
export const VStack = React.forwardRef<HTMLDivElement, VStackProps>(
	({ gap, align, className, ...props }, ref) => (
		<div
			ref={ref}
			className={cn(vStackVariants({ gap, align }), className)}
			{...props}
		/>
	),
);
VStack.displayName = "VStack";

const hStackVariants = cva("flex flex-row", {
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

export interface HStackProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof hStackVariants> {}

// HStack: horizontal flex row with a gap.
export const HStack = React.forwardRef<HTMLDivElement, HStackProps>(
	({ gap, align, justify, wrap, className, ...props }, ref) => (
		<div
			ref={ref}
			className={cn(hStackVariants({ gap, align, justify, wrap }), className)}
			{...props}
		/>
	),
);
HStack.displayName = "HStack";

// Section: a titled or grouped region of a page (renders <section>).
export const Section = React.forwardRef<
	HTMLElement,
	React.HTMLAttributes<HTMLElement>
>(({ className, ...props }, ref) => (
	<section ref={ref} className={cn("space-y-3", className)} {...props} />
));
Section.displayName = "Section";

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

// PageContainer: the page's <main> landmark with a centered container.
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
