import {
    createElement,
    forwardRef,
    isValidElement
} from "react";

import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { liquidbuttonVariants } from "@/components/ui/liquid-glass-button";

const variantMap = {
    primary: "default",
    default: "default",
    cool: "default",
    secondary: "secondary",
    danger: "destructive",
    destructive: "destructive",
    outline: "outline",
    ghost: "ghost",
    success: "success",
    link: "link",
    liquid: "outline"
};

const sizeMap = {
    sm: "sm",
    md: "md",
    lg: "lg",
    xl: "xl",
    xxl: "xxl",
    icon: "icon"
};

// Supports JSX elements and Lucide forwardRef icons
const renderIcon = (Icon, iconSize) => {
    if (!Icon) return null;

    if (isValidElement(Icon)) {
        return Icon;
    }

    return createElement(Icon, { size: iconSize });
};

const Button = forwardRef(function Button(
    {
        children,
        type = "button",
        variant = "primary",
        size = "md",
        loading = false,
        loadingText,
        icon: Icon,
        iconRight: IconRight,
        disabled = false,
        className = "",
        ...props
    },
    ref
) {
    const mappedVariant = variantMap[variant] || "default";
    const mappedSize = sizeMap[size] || "md";
    const iconSize = size === "sm" ? 14 : 16;

    return (
        <button
            ref={ref}
            type={type}
            disabled={disabled || loading}
            data-slot="button"
            className={cn(
                "relative overflow-hidden select-none font-semibold shadow-sm transition-all duration-200 active:scale-[0.98]",
                liquidbuttonVariants({ variant: mappedVariant, size: mappedSize }),
                className
            )}
            {...props}
        >
            <span className="pointer-events-none relative z-10 inline-flex items-center justify-center gap-2">
                {loading ? (
                    <>
                        <Loader2 size={iconSize} className="animate-spin" />
                        <span>{loadingText || children}</span>
                    </>
                ) : (
                    <>
                        {Icon && renderIcon(Icon, iconSize)}
                        {children}
                        {IconRight && renderIcon(IconRight, iconSize)}
                    </>
                )}
            </span>
        </button>
    );
});

export default Button;
