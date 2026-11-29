function PageHeader({
    title,
    description,
    buttonText,
    onButtonClick,
    showButton = true
}) {
    return (
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            {/* Page Information */}
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
                    {title}
                </h1>

                {description && (
                    <p className="mt-1 text-sm text-zinc-500">
                        {description}
                    </p>
                )}
            </div>

            {/* Action Button */}
            {showButton && buttonText && (
                <button
                    type="button"
                    onClick={onButtonClick}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 via-blue-500 to-sky-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 transition hover:from-sky-600 hover:to-blue-600 hover:shadow-sky-500/40"
                >
                    <span className="text-lg">+</span>
                    {buttonText}
                </button>
            )}
        </div>
    );
}

export default PageHeader;
