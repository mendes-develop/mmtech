import { type VariantProps, cva } from "class-variance-authority";
import NextLink from "next/link";
import * as React from "react";

import { cn } from "@repo/ui/lib/utils";

// Link: the design system link. Wraps next/link so apps do not use <a> or next/link directly.
const linkVariants = cva(
	"underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
	{
		variants: {
			variant: {
				default: "text-primary",
				muted: "text-muted-foreground hover:text-foreground",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

export interface LinkProps
	extends React.ComponentPropsWithoutRef<typeof NextLink>,
		VariantProps<typeof linkVariants> {}

export const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(
	({ variant, className, ...props }, ref) => (
		<NextLink
			ref={ref}
			className={cn(linkVariants({ variant }), className)}
			{...props}
		/>
	),
);
Link.displayName = "Link";
