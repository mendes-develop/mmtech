import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";

import { cn } from "@repo/ui/lib/utils";

// Text, headings and lists. Apps use these instead of raw h1-h6, p, ul, ol, li.

const headingVariants = cva("scroll-m-20 font-semibold tracking-tight", {
	variants: {
		level: {
			1: "text-3xl",
			2: "text-2xl",
			3: "text-xl",
			4: "text-lg",
		},
	},
	defaultVariants: {
		level: 1,
	},
});

export interface HeadingProps
	extends React.HTMLAttributes<HTMLHeadingElement>,
		VariantProps<typeof headingVariants> {}

const headingTags = {
	1: "h1",
	2: "h2",
	3: "h3",
	4: "h4",
} as const;

export function Heading({ level = 1, className, ...props }: HeadingProps) {
	const Tag = headingTags[level ?? 1];
	return (
		<Tag className={cn(headingVariants({ level }), className)} {...props} />
	);
}

const textVariants = cva("", {
	variants: {
		variant: {
			body: "leading-7",
			lead: "text-xl text-muted-foreground",
			muted: "text-sm text-muted-foreground",
			small: "text-sm font-medium leading-none",
		},
	},
	defaultVariants: {
		variant: "body",
	},
});

export interface TextProps
	extends React.HTMLAttributes<HTMLElement>,
		VariantProps<typeof textVariants> {
	// Element to render. Default is a paragraph; use "span" inline, "div" or "label" when needed.
	as?: "p" | "span" | "div" | "label";
}

export const Text = React.forwardRef<HTMLElement, TextProps>(
	({ as: Tag = "p", variant, className, ...props }, ref) => {
		const Element = Tag as React.ElementType;
		return (
			<Element
				ref={ref}
				className={cn(textVariants({ variant }), className)}
				{...props}
			/>
		);
	},
);
Text.displayName = "Text";

export const List = React.forwardRef<
	HTMLUListElement,
	React.HTMLAttributes<HTMLUListElement>
>(({ className, ...props }, ref) => (
	<ul
		ref={ref}
		className={cn("my-4 ml-6 list-disc [&>li]:mt-2", className)}
		{...props}
	/>
));
List.displayName = "List";

export const ListItem = React.forwardRef<
	HTMLLIElement,
	React.LiHTMLAttributes<HTMLLIElement>
>(({ className, ...props }, ref) => (
	<li ref={ref} className={cn(className)} {...props} />
));
ListItem.displayName = "ListItem";
