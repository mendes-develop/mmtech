"use client";

import * as React from "react";
import {
	type FieldValues,
	FormProvider,
	type UseFormReturn,
} from "react-hook-form";

import { cn } from "@repo/ui/lib/utils";

// Renders a real <form> element. Use this in apps instead of a raw <form>.
// Pass `form` (from react-hook-form's useForm) to share form context with
// Form fields; omit it for plain forms that handle submit themselves.
// Note: `Form` in ./form is the react-hook-form context provider and renders
// no <form> element.

export interface FormElementProps
	extends React.FormHTMLAttributes<HTMLFormElement> {
	form?: UseFormReturn<FieldValues>;
}

export const FormElement = React.forwardRef<HTMLFormElement, FormElementProps>(
	({ form, className, children, ...props }, ref) => {
		const element = (
			<form ref={ref} className={cn(className)} {...props}>
				{children}
			</form>
		);
		return form ? <FormProvider {...form}>{element}</FormProvider> : element;
	},
);
FormElement.displayName = "FormElement";
