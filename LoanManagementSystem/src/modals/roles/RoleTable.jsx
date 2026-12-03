import {
    Plus,
    Search,
    Trash2,
    RefreshCw,
    ShieldCheck,
    Pencil,
    ArrowUpDown,
    ArrowUp,
    ArrowDown,
    ChevronLeft,
    ChevronRight
} from "lucide-react";

import { Button } from "../../components/common";

export default function RoleTable({
    roles,
    loading,
    error,
    success,
    canManage,
    canDelete,
    summary,
    searchInput,
    onSearchChange,
    statusFilter,
    onStatusFilterChange,
    sortBy,
    sortDirection,
    onSort,
    pageNumber,
    pageSize,
    totalRecords,
    totalPages,
    onPageChange,
    onPageSizeChange,
    onRefresh,
    onAdd,
    onEdit,
    onDelete
}) {
    const renderSortIcon = (column) => {
        if (sortBy !== column) {
            return <ArrowUpDown size={14} className="text-zinc-500" />;
        }
        return sortDirection === "asc" ? (
            <ArrowUp size={14} className="text-pink-600" />
        ) : (
            <ArrowDown size={14} className="text-pink-600" />
        );
    };

    const controlClass =
        "rounded-xl border border-pink-100 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none transition focus:border-pink-500/70 focus:bg-pink-100/60 focus:ring-4 focus:ring-pink-500/10";

    const startRecord = totalRecords === 0 ? 0 : (pageNumber - 1) * pageSize + 1;
    const endRecord = Math.min(pageNumber * pageSize, totalRecords);

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
                        Role Management
                    </h1>
                    <p className="mt-1 text-sm text-zinc-500">
                        Create and manage system roles.
                    </p>
                </div>

                {canManage && (
                    <Button onClick={onAdd} icon={Plus}>
                        Add New Role
                    </Button>
                )}
            </div>

            {/* Messages */}
            {error && (
                <div className="rounded-xl border border-red-200 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                    {error}
                </div>
            )}

            {success && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">
                    {success}
                </div>
            )}

            {/* Summary Cards */}
            {summary && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-xl shadow-pink-500/5">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-zinc-500">Total Roles</p>
                                <h2 className="mt-2 text-3xl font-bold text-zinc-900">
                                    {summary.total}
                                </h2>
                            </div>
                            <div className="rounded-xl border border-pink-500/25 bg-pink-500/15 p-3 text-pink-600">
                                <ShieldCheck size={24} />
                            </div>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-xl shadow-pink-500/5">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm text-zinc-500">Active Roles</p>
                                <h2 className="mt-2 text-3xl font-bold text-emerald-400">
                                    {summary.active}
                                </h2>
                            </div>
                            <div className="rounded-xl border border-emerald-200 bg-emerald-500/15 p-3 text-emerald-400">
                                <ShieldCheck size={24} />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Roles Table */}
            <div className="overflow-hidden rounded-2xl border border-pink-100 bg-white shadow-xl shadow-pink-500/5">
                {/* Table Header Controls */}
                <div className="flex flex-col gap-3 border-b border-pink-100 p-5 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h2 className="font-semibold text-zinc-900">All Roles</h2>
                        <p className="mt-1 text-xs text-zinc-500">
                            Manage roles and their information.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative w-full sm:w-60">
                            <Search
                                size={17}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
                            />
                            <input
                                type="text"
                                value={searchInput}
                                onChange={(e) => onSearchChange(e.target.value)}
                                placeholder="Search roles..."
                                className={`${controlClass} w-full pl-10`}
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(e) => onStatusFilterChange(e.target.value)}
                            className={controlClass}
                        >
                            <option value="">All Statuses</option>
                            <option value="true">Active</option>
                            <option value="false">Inactive</option>
                        </select>

                        <select
                            value={pageSize}
                            onChange={(e) => onPageSizeChange(Number(e.target.value))}
                            className={controlClass}
                            aria-label="Rows per page"
                        >
                            <option value={5}>5 / page</option>
                            <option value={10}>10 / page</option>
                            <option value={20}>20 / page</option>
                            <option value={50}>50 / page</option>
                        </select>

                        <Button
                            variant="secondary"
                            onClick={onRefresh}
                            className="p-2.5"
                            title="Refresh"
                        >
                            <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
                        </Button>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-pink-100 bg-pink-50/50 text-xs uppercase tracking-wider text-zinc-500">
                            <tr>
                                <th className="px-6 py-4">
                                    <button
                                        type="button"
                                        onClick={() => onSort("name")}
                                        className="inline-flex items-center gap-1.5 font-semibold uppercase hover:text-pink-600"
                                    >
                                        Role {renderSortIcon("name")}
                                    </button>
                                </th>

                                <th className="px-6 py-4">
                                    <button
                                        type="button"
                                        onClick={() => onSort("key")}
                                        className="inline-flex items-center gap-1.5 font-semibold uppercase hover:text-pink-600"
                                    >
                                        Role Key {renderSortIcon("key")}
                                    </button>
                                </th>

                                <th className="px-6 py-4 font-semibold">Description</th>

                                <th className="px-6 py-4">
                                    <button
                                        type="button"
                                        onClick={() => onSort("isActive")}
                                        className="inline-flex items-center gap-1.5 font-semibold uppercase hover:text-pink-600"
                                    >
                                        Status {renderSortIcon("isActive")}
                                    </button>
                                </th>

                                <th className="px-6 py-4 text-right font-semibold">Actions</th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-pink-50">
                            {loading ? (
                                <tr>
                                    <td colSpan="5" className="px-6 py-12 text-center text-zinc-500">
                                        Loading roles...
                                    </td>
                                </tr>
                            ) : roles.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="px-6 py-12 text-center text-zinc-500">
                                        No roles found.
                                    </td>
                                </tr>
                            ) : (
                                roles.map((role) => (
                                    <tr
                                        key={role.id}
                                        className="transition hover:bg-pink-50/50"
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-pink-500/25 bg-pink-500/15 text-pink-600">
                                                    <ShieldCheck size={19} />
                                                </div>
                                                <span className="font-semibold text-zinc-900">
                                                    {role.name}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center whitespace-nowrap rounded-lg border border-pink-100 bg-pink-50/60 px-3 py-1 text-xs font-semibold text-pink-700">
                                                {role.key}
                                            </span>
                                        </td>

                                        <td className="max-w-xs px-6 py-4 text-zinc-500">
                                            {role.description || "No description"}
                                        </td>

                                        <td className="px-6 py-4">
                                            <span
                                                className={`inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${role.isActive
                                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                    : "border-red-200 bg-red-50 text-red-600"
                                                    }`}
                                            >
                                                {role.isActive ? "Active" : "Inactive"}
                                            </span>
                                        </td>

                                        <td className="px-6 py-4">
                                            <div className="flex justify-end gap-2">
                                                {canManage && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onEdit(role)}
                                                        className="rounded-lg p-2 text-pink-600 transition hover:bg-pink-500/15 hover:text-pink-700"
                                                        title="Edit role"
                                                    >
                                                        <Pencil size={17} />
                                                    </button>
                                                )}

                                                {canDelete && role.key !== "ADMIN" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onDelete(role)}
                                                        className="rounded-lg p-2 text-red-400 transition hover:bg-red-500/15 hover:text-red-300"
                                                        title="Delete role"
                                                    >
                                                        <Trash2 size={17} />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Footer */}
                <div className="flex flex-col items-center justify-between gap-3 border-t border-pink-100 px-6 py-4 sm:flex-row">
                    <p className="text-xs text-zinc-500">
                        Showing {startRecord}–{endRecord} of {totalRecords} roles
                    </p>

                    <div className="flex items-center gap-2">
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
                            disabled={pageNumber <= 1 || loading}
                            icon={ChevronLeft}
                        >
                            Previous
                        </Button>

                        <span className="px-2 text-xs font-medium text-zinc-700">
                            Page {totalPages === 0 ? 0 : pageNumber} of {totalPages}
                        </span>

                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onPageChange(Math.min(totalPages, pageNumber + 1))}
                            disabled={pageNumber >= totalPages || loading}
                            iconRight={ChevronRight}
                        >
                            Next
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
