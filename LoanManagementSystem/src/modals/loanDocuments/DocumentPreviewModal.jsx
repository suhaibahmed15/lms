import { Download, ExternalLink, FileText, Loader2 } from "lucide-react";
import Modal from "../../components/common/Modal";
import Button from "../../components/common/Button";

const isImageFile = (doc, contentType) => {
    const type = (contentType || doc?.contentType || "").toLowerCase();
    const name = (doc?.fileName || "").toLowerCase();
    return (
        type.startsWith("image/") ||
        /\.(png|jpe?g|gif|webp|bmp|svg)$/.test(name)
    );
};

const isPdfFile = (doc, contentType) => {
    const type = (contentType || doc?.contentType || "").toLowerCase();
    const name = (doc?.fileName || "").toLowerCase();
    return type === "application/pdf" || name.endsWith(".pdf");
};

const formatFileSize = (bytes) => {
    if (!bytes) return "0 KB";
    return bytes >= 1024 * 1024
        ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
        : `${(bytes / 1024).toFixed(1)} KB`;
};

export default function DocumentPreviewModal({
    isOpen,
    onClose,
    document,
    previewUrl,
    contentType,
    loading = false,
    error = "",
    onDownload
}) {
    if (!document) return null;

    const showImage = previewUrl && isImageFile(document, contentType);
    const showPdf = previewUrl && isPdfFile(document, contentType);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={document.fileName || "Document Preview"}
            subtitle={`${document.documentType || "Document"} • ${formatFileSize(document.fileSizeBytes)}`}
            size="xl"
            footer={
                <>
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Close
                    </Button>
                    {previewUrl && (
                        <a
                            href={previewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-pink-400 hover:bg-pink-50 hover:text-pink-700"
                        >
                            <ExternalLink size={14} />
                            <span>Open in Tab</span>
                        </a>
                    )}
                    <Button
                        type="button"
                        variant="primary"
                        icon={Download}
                        onClick={() => onDownload?.(document)}
                        disabled={loading}
                    >
                        Download
                    </Button>
                </>
            }
        >
            {loading ? (
                <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-sm text-zinc-500">
                    <Loader2 size={28} className="animate-spin text-pink-600" />
                    <span>Loading document preview...</span>
                </div>
            ) : error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
                    {error}
                </div>
            ) : showImage ? (
                <div className="flex items-center justify-center rounded-2xl border border-pink-100 bg-pink-50/30 p-3">
                    <img
                        src={previewUrl}
                        alt={document.fileName || "Document preview"}
                        className="max-h-[65vh] w-auto rounded-xl object-contain shadow-sm"
                    />
                </div>
            ) : showPdf ? (
                <iframe
                    src={previewUrl}
                    title={document.fileName || "PDF Preview"}
                    className="h-[65vh] w-full rounded-2xl border border-pink-100 bg-white"
                />
            ) : (
                <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-pink-100 bg-pink-50/30 p-8 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-100 text-pink-600">
                        <FileText size={24} />
                    </div>
                    <div>
                        <p className="text-sm font-semibold text-zinc-900">
                            Preview not available for this file type
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                            You can download <strong>{document.fileName}</strong> to open it on your device.
                        </p>
                    </div>
                </div>
            )}
        </Modal>
    );
}
