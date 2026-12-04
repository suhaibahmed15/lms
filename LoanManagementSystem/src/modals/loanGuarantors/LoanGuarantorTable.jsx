function LoanGuarantorTable({
    guarantors,
    loading,
    canManage,
    canReview,
    onEdit,
    onDelete,
    onVerify,
    onReject,
}) {
    const getStatusStyle = (statusKey) => {
        switch (statusKey) {
            case "GUARANTOR_VERIFIED":
                return "bg-emerald-50 text-emerald-700 border-emerald-200";

            case "GUARANTOR_REJECTED":
                return "bg-red-50 text-red-600 border-red-200";

            default:
                return "bg-amber-50 text-amber-700 border-amber-200";
        }
    };

    if (loading) {
        return (
            <div className="rounded-2xl border border-pink-100 bg-white p-10 text-center text-zinc-500 shadow-sm">
                Loading guarantors...
            </div>
        );
    }

    if (!guarantors.length) {
        return (
            <div className="rounded-2xl border border-pink-100 bg-white p-10 text-center shadow-sm">
                <p className="font-semibold text-zinc-900">No guarantors found</p>
                <p className="mt-1 text-sm text-zinc-500">
                    No guarantors have been added to this application yet.
                </p>
            </div>
        );
    }

    const showActionsColumn =
        canManage ||
        (canReview &&
            guarantors.some(
                (guarantor) => guarantor.statusKey === "GUARANTOR_PENDING"
            ));

    return (
        <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white shadow-sm">
            <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left text-sm">
                    <thead className="border-b border-pink-100 bg-pink-50/40">
                        <tr className="text-xs uppercase tracking-wider text-zinc-600">
                            <th className="px-5 py-4 font-semibold">Guarantor</th>
                            <th className="px-5 py-4 font-semibold">Contact</th>
                            <th className="px-5 py-4 font-semibold">National ID</th>
                            <th className="px-5 py-4 font-semibold">Relationship</th>
                            <th className="px-5 py-4 font-semibold">Status</th>
                            <th className="px-5 py-4 font-semibold">Added On</th>
                            {showActionsColumn && (
                                <th className="px-5 py-4 font-semibold text-right">Actions</th>
                            )}
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-pink-100/80">
                        {guarantors.map((guarantor) => {
                            const isPending =
                                guarantor.statusKey === "GUARANTOR_PENDING";
                            const hasRowActions =
                                canManage || (canReview && isPending);

                            return (
                                <tr
                                    key={guarantor.id}
                                    className="text-zinc-700 transition hover:bg-pink-50/35"
                                >
                                    <td className="px-5 py-4">
                                        <p className="font-semibold text-zinc-900">
                                            {guarantor.fullName}
                                        </p>
                                        <p className="mt-1 text-xs text-zinc-500">
                                            {guarantor.email || "No email"}
                                        </p>
                                    </td>

                                    <td className="px-5 py-4">
                                        {guarantor.phoneNumber}
                                    </td>

                                    <td className="px-5 py-4">
                                        {guarantor.nationalIdNumber || "—"}
                                    </td>

                                    <td className="px-5 py-4">
                                        {guarantor.relationshipToApplicant || "—"}
                                    </td>

                                    <td className="px-5 py-4">
                                        <span
                                            className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${getStatusStyle(
                                                guarantor.statusKey
                                            )}`}
                                        >
                                            {guarantor.statusName}
                                        </span>
                                    </td>

                                    <td className="px-5 py-4 text-xs text-zinc-500">
                                        {guarantor.createdAt
                                            ? new Date(
                                                guarantor.createdAt
                                            ).toLocaleDateString()
                                            : "—"}
                                    </td>

                                    {showActionsColumn && (
                                        <td className="px-5 py-4">
                                            {hasRowActions ? (
                                                <div className="flex justify-end gap-2">
                                                    {canManage && (
                                                        <>
                                                            <button
                                                                onClick={() => onEdit(guarantor)}
                                                                className="rounded-lg border border-pink-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-pink-400 hover:bg-pink-50 hover:text-pink-700 cursor-pointer"
                                                            >
                                                                Edit
                                                            </button>

                                                            <button
                                                                onClick={() => onDelete(guarantor)}
                                                                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-100 cursor-pointer"
                                                            >
                                                                Delete
                                                            </button>
                                                        </>
                                                    )}

                                                    {canReview && isPending && (
                                                        <>
                                                            <button
                                                                onClick={() => onVerify(guarantor)}
                                                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 cursor-pointer"
                                                            >
                                                                Verify
                                                            </button>

                                                            <button
                                                                onClick={() => onReject(guarantor)}
                                                                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-100 cursor-pointer"
                                                            >
                                                                Reject
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="flex justify-end">
                                                    <span className="inline-flex items-center whitespace-nowrap rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-500">
                                                        Reviewed
                                                    </span>
                                                </div>
                                            )}
                                        </td>
                                    )}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default LoanGuarantorTable;