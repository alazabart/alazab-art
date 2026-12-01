import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Mail, MapPin, Phone, Globe } from "lucide-react";
import { COMPANY } from "@/lib/azdocs/company";
import { getCategoryById } from "@/lib/documents/categories";
import { computeTableRows, computeTableSummary, formatNumber } from "@/lib/documents/engine";
import type { DocumentTemplate, StructuredDocumentPayload } from "@/lib/documents/types";
import { OFFICIAL_STAMPS } from "@/lib/sign/render";
import logo from "@/assets/alazab-logo.png.asset.json";
import watermark from "@/assets/az-watermark.png.asset.json";

interface Props {
  payload: StructuredDocumentPayload;
  template: DocumentTemplate;
  verifyUrl?: string;
  compactScale?: boolean;
}

/**
 * Unified official ALAZAB ART document renderer.
 * Supports A4 & A3, Portrait & Landscape, Arabic (RTL) & English (LTR),
 * with #030957 primary navy, #FFB900 accent yellow, AZ watermark, DIN Next Arabic stack,
 * dynamic fields, computed tables, photos, signatures, and live verification QR code.
 */
export function AlazabDocRenderer({ payload, template, verifyUrl, compactScale }: Props) {
  const isAr = payload.lang === "ar";
  const dir = isAr ? "rtl" : "ltr";
  const category = getCategoryById(payload.category);
  const [qrUrl, setQrUrl] = useState("");

  useEffect(() => {
    let active = true;
    const verificationText =
      verifyUrl ||
      `https://alazab.art/verify?ref=${encodeURIComponent(payload.docNumber)}&rev=${encodeURIComponent(payload.revision)}&date=${encodeURIComponent(payload.issueDate)}`;
    QRCode.toDataURL(verificationText, {
      width: 220,
      margin: 0,
      errorCorrectionLevel: "M",
      color: { dark: "#030957", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl("");
      });
    return () => {
      active = false;
    };
  }, [payload.docNumber, payload.revision, payload.issueDate, verifyUrl]);

  const sizeClass =
    payload.paperSize === "A3"
      ? payload.orientation === "landscape"
        ? "az-eng-a3-landscape"
        : "az-eng-a3-portrait"
      : payload.orientation === "landscape"
        ? "az-eng-a4-landscape"
        : "az-eng-a4-portrait";

  const partyRoleLabel = {
    client: isAr ? "العميل / المالك" : "Client / Owner",
    supplier: isAr ? "المورد" : "Supplier",
    consultant: isAr ? "الاستشاري" : "Consultant",
    contractor: isAr ? "المقاول" : "Contractor",
  }[payload.party.role];

  const sigStatusLabel = (status: "pending" | "approved" | "rejected") => {
    if (status === "approved") return isAr ? "معتمد" : "Approved";
    if (status === "rejected") return isAr ? "مرفوض" : "Rejected";
    return isAr ? "بانتظار التوقيع" : "Pending";
  };

  return (
    <div
      className={`az-eng-print-root flex flex-col items-center ${compactScale ? "az-eng-preview-fit" : ""}`}
    >
      <style>{`
        @media print {
          @page {
            size: ${payload.paperSize} ${payload.orientation};
            margin: 0;
          }
        }
      `}</style>
      <article
        dir={dir}
        lang={payload.lang}
        className={`az-eng-page ${sizeClass}`}
        aria-label={payload.title}
      >
        {/* Top Brand Ribbon */}
        <div className="az-eng-ribbon" dir="ltr">
          <span>
            {payload.docNumber} · {payload.revision}
          </span>
        </div>

        {/* AZ Official Watermark */}
        <img
          className="az-watermark"
          src={watermark.url}
          alt=""
          aria-hidden="true"
          style={{ opacity: 0.09 }}
        />

        <div className="az-eng-inner">
          {/* Header */}
          <header className="az-eng-header">
            <div className="az-eng-brand">
              <img className="az-eng-logo" src={logo.url} alt="ALAZAB ART" />
              <div className="az-eng-brand-meta">
                <strong>ALAZAB ART</strong>
                <span>{isAr ? "للتصميم المعماري والمقاولات" : "Architecture & Contracting"}</span>
                <span>
                  {isAr ? "الرقم الضريبي:" : "Tax ID:"} {COMPANY.taxNumber}
                </span>
              </div>
            </div>
            <div className="az-eng-title-box">
              <span className="az-eng-cat-kicker">
                {isAr ? (category?.ar ?? payload.category) : (category?.en ?? payload.category)}
              </span>
              <h1>{payload.title || (isAr ? template.nameAr : template.nameEn)}</h1>
              <p>
                {isAr ? template.nameEn : template.nameAr} · {payload.paperSize}
              </p>
            </div>
          </header>

          {/* Auto-populated Project & Party Info Panel */}
          <section className="az-eng-meta-grid">
            <div className="az-eng-meta-cell">
              <b>{isAr ? "الرقم المرجعي:" : "Document No:"}</b>
              <span className="font-mono" dir="ltr">
                {payload.docNumber}
              </span>
            </div>
            <div className="az-eng-meta-cell">
              <b>{isAr ? "تاريخ الإصدار:" : "Issue Date:"}</b>
              <span className="font-mono" dir="ltr">
                {payload.issueDate}
              </span>
            </div>
            <div className="az-eng-meta-cell">
              <b>{isAr ? "اسم المشروع:" : "Project:"}</b>
              <span>{payload.project.name || "—"}</span>
            </div>
            <div className="az-eng-meta-cell">
              <b>{isAr ? "كود المشروع:" : "Project Code:"}</b>
              <span className="font-mono" dir="ltr">
                {payload.project.code || "—"}
              </span>
            </div>
            <div className="az-eng-meta-cell">
              <b>{partyRoleLabel}:</b>
              <span>{payload.party.name || payload.project.clientName || "—"}</span>
            </div>
            <div className="az-eng-meta-cell">
              <b>{isAr ? "الموقع / العنوان:" : "Location:"}</b>
              <span>{payload.project.location || "—"}</span>
            </div>
            {payload.party.contact && (
              <div className="az-eng-meta-cell">
                <b>{isAr ? "بيانات التواصل:" : "Contact:"}</b>
                <span>{payload.party.contact}</span>
              </div>
            )}
            <div className="az-eng-meta-cell">
              <b>{isAr ? "الإصدار:" : "Revision:"}</b>
              <span className="font-mono" dir="ltr">
                {payload.revision}
              </span>
            </div>
          </section>

          {/* Dynamic Fields */}
          {template.fields.length > 0 && (
            <section className="az-eng-section">
              <h2 className="az-eng-section-title">
                {isAr ? "البيانات التفصيلية للمستند" : "Document Details"}
              </h2>
              <div className="az-eng-fields-grid">
                {template.fields.map((field) => {
                  const raw = payload.values[field.key];
                  let displayValue = "—";
                  if (field.type === "checkbox") {
                    displayValue = raw ? (isAr ? "نعم" : "Yes") : isAr ? "لا" : "No";
                  } else if (field.type === "select" && field.options) {
                    const found = field.options.find((o) => o.value === raw);
                    displayValue = found ? (isAr ? found.ar : found.en) : String(raw || "—");
                  } else if (field.type === "currency") {
                    displayValue =
                      raw !== "" && raw !== undefined
                        ? `${formatNumber(Number(raw))} ${payload.currency}`
                        : "—";
                  } else if (raw !== undefined && raw !== null && String(raw).trim() !== "") {
                    displayValue = String(raw);
                  }

                  const isFull = field.width === "full" || field.type === "textarea";
                  return (
                    <div
                      key={field.key}
                      className={`az-eng-field-item ${isFull ? "az-eng-field-full" : ""}`}
                    >
                      <span className="az-eng-field-label">
                        {isAr ? field.labelAr : field.labelEn}
                      </span>
                      <div className="az-eng-field-value">{displayValue}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Dynamic Calculated Tables */}
          {template.tables.map((tbl) => {
            const rows = computeTableRows(tbl, payload.tables[tbl.id] ?? []);
            const summary = tbl.showTotals
              ? computeTableSummary(tbl, rows, payload.vatRate, payload.currency)
              : null;
            return (
              <section key={tbl.id} className="az-eng-section">
                <h2 className="az-eng-section-title">{isAr ? tbl.titleAr : tbl.titleEn}</h2>
                <table className="az-eng-table">
                  <colgroup>
                    {tbl.columns.map((c) => (
                      <col
                        key={c.key}
                        style={c.widthPct ? { width: `${c.widthPct}%` } : undefined}
                      />
                    ))}
                  </colgroup>
                  <thead>
                    <tr>
                      {tbl.columns.map((c) => (
                        <th key={c.key}>{isAr ? c.labelAr : c.labelEn}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length > 0 ? (
                      rows.map((row, ri) => (
                        <tr key={ri}>
                          {tbl.columns.map((col) => {
                            const val = row[col.key];
                            const isNum =
                              col.type === "number" ||
                              col.type === "currency" ||
                              col.type === "computed";
                            return (
                              <td
                                key={col.key}
                                className={isNum ? "az-eng-num" : "az-eng-text-cell"}
                              >
                                {col.type === "currency" || col.type === "computed"
                                  ? formatNumber(Number(val ?? 0))
                                  : String(val ?? "—")}
                              </td>
                            );
                          })}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={tbl.columns.length} className="az-eng-empty-row">
                          {isAr ? "لا توجد بنود مضافة" : "No rows recorded"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {summary && tbl.totalColumnKey && (
                  <div className="az-eng-totals-wrap">
                    <table className="az-eng-totals">
                      <tbody>
                        <tr>
                          <th>{isAr ? "الإجمالي الفرعي" : "Subtotal"}</th>
                          <td className="az-eng-num">
                            {formatNumber(summary.subtotal)}{" "}
                            {tbl.enableVat || tbl.columns.some((c) => c.type === "currency")
                              ? payload.currency
                              : ""}
                          </td>
                        </tr>
                        {tbl.enableVat && (
                          <tr>
                            <th>
                              {isAr
                                ? `ضريبة القيمة المضافة (${payload.vatRate}%)`
                                : `VAT (${payload.vatRate}%)`}
                            </th>
                            <td className="az-eng-num">
                              {formatNumber(summary.vatAmount)} {payload.currency}
                            </td>
                          </tr>
                        )}
                        <tr className="az-eng-final-row">
                          <th>{isAr ? "الإجمالي النهائي" : "Grand Total"}</th>
                          <td className="az-eng-num">
                            {formatNumber(summary.grandTotal)}{" "}
                            {tbl.enableVat || tbl.columns.some((c) => c.type === "currency")
                              ? payload.currency
                              : ""}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    {summary.wordsAr && (
                      <p className="az-eng-words" dir="rtl">
                        <b>المبلغ كتابة:</b> {summary.wordsAr}
                      </p>
                    )}
                  </div>
                )}
              </section>
            );
          })}

          {/* Embedded Site / Evidence Photos */}
          {payload.photos.length > 0 && (
            <section className="az-eng-section">
              <h2 className="az-eng-section-title">
                {isAr ? "المرفقات والصور الميدانية" : "Photographic Documentation"}
              </h2>
              <div className="az-eng-photos-grid">
                {payload.photos.map((photo) => (
                  <figure key={photo.id} className="az-eng-photo-card">
                    <img
                      src={photo.url}
                      alt={photo.caption || payload.title}
                      referrerPolicy="no-referrer"
                    />
                    {photo.caption && <figcaption>{photo.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            </section>
          )}

          {/* Linked Project Documents */}
          {payload.linkedDocs.length > 0 && (
            <section className="az-eng-section">
              <h2 className="az-eng-section-title">
                {isAr ? "المستندات والحركات المرتبطة" : "Linked Project Documents"}
              </h2>
              <div className="az-eng-linked-list">
                {payload.linkedDocs.map((ld) => (
                  <div key={ld.id} className="az-eng-linked-item">
                    <span className="font-mono" dir="ltr">
                      {ld.docNumber || ld.id.slice(0, 8)}
                    </span>
                    <span>{ld.title}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Notes */}
          {payload.notes.trim() && (
            <section className="az-eng-notes">
              <h3>{isAr ? "ملاحظات واشتراطات" : "Notes & Conditions"}</h3>
              <p>{payload.notes}</p>
            </section>
          )}

          {/* Signatures + QR Code Verification */}
          <section className="az-eng-sign-row">
            <div className="az-eng-signatures">
              {payload.signatures.map((sig) => (
                <div key={sig.slotId} className="az-eng-sig-box">
                  {(sig.status === "approved" || sig.status === "rejected") && (
                    <img
                      src={
                        sig.status === "approved"
                          ? OFFICIAL_STAMPS.approved
                          : OFFICIAL_STAMPS.rejected
                      }
                      alt={sigStatusLabel(sig.status)}
                      className="az-eng-sig-stamp"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div className="az-eng-sig-role">{isAr ? sig.roleAr : sig.roleEn}</div>
                  <div className="az-eng-sig-name">{sig.name || " "}</div>
                  <div className="az-eng-sig-line" />
                  <div className="az-eng-sig-foot">
                    <span>{sigStatusLabel(sig.status)}</span>
                    <span dir="ltr">{sig.signedAt || "____ / ____ / ____"}</span>
                  </div>
                </div>
              ))}
            </div>
            {qrUrl && (
              <div className="az-eng-qr-block">
                <img src={qrUrl} alt="Document Verification QR" />
                <span>{isAr ? "تحقق إلكتروني" : "Verify Doc"}</span>
              </div>
            )}
          </section>
        </div>

        {/* Corporate Footer */}
        <footer className="az-foot">
          <div className="az-contacts" dir="ltr">
            <span>
              <i>
                <MapPin />
              </i>
              {COMPANY.address}
            </span>
            <span>
              <i>
                <Mail />
              </i>
              {COMPANY.email}
            </span>
            <span>
              <i>
                <Phone />
              </i>
              {COMPANY.phone}
            </span>
            <span>
              <i>
                <Globe />
              </i>
              alazab.art
            </span>
          </div>
        </footer>
        <div className="az-bar" />
      </article>
    </div>
  );
}
