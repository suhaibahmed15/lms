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
                "relative overflow-hidden backdrop-blur-md select-none font-semibold",
                liquidbuttonVariants({ variant: mappedVariant, size: mappedSize }),
                className
            )}
            {...props}
        >
            {/* Liquid glass specular rim & inner frost highlight */}
            <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 rounded-full shadow-[0_0_6px_rgba(219,39,119,0.06),0_3px_10px_rgba(24,24,27,0.08),inset_2px_2px_1px_-1px_rgba(255,255,255,0.85),inset_-2px_-2px_1px_-1px_rgba(255,255,255,0.45),inset_0_0_6px_2px_rgba(255,255,255,0.2)] transition-all"
            />
            <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2 top-0.5 z-0 h-1/2 rounded-full bg-gradient-to-b from-white/35 to-transparent"
            />
            <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 isolate -z-10 h-full w-full overflow-hidden rounded-full"
                style={{ backdropFilter: 'url("#container-glass") blur(8px)' }}
            />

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
