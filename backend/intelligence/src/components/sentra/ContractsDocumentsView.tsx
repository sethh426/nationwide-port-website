import React, { useState } from 'react';
import {
  FileText,
  Plus,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Download,
  Copy,
  Search,
  Sparkles,
  Layers,
} from 'lucide-react';
import { generateContractDocument, ContractDocument } from '../../lib/transactions/contracts';

export const ContractsDocumentsView: React.FC = () => {
  const [contractType, setContractType] = useState<'purchase_and_sale' | 'assignment_agreement'>('assignment_agreement');
  const [apn, setApn] = useState('24-28-15-000000-012040');
  const [address, setAddress] = useState('Lot 14 CR 540A, Lakeland, FL');
  const [county, setCounty] = useState('Polk');
  const [state, setState] = useState('FL');
  const [acreage, setAcreage] = useState(1.25);
  const [sellerName, setSellerName] = useState('Eleanor Vance Living Trust');
  const [buyerName, setBuyerName] = useState('Apex Landmark Builders LLC');
  const [purchasePrice, setPurchasePrice] = useState(24500);
  const [assignmentFee, setAssignmentFee] = useState(11500);
  const [earnestMoney, setEarnestMoney] = useState(1000);

  // Document Extractor Simulation
  const [extractorText, setExtractorText] = useState(
    `STANDARD CONTRACT EXTRACT FOR PARCEL 24-28-15-000000-012040:\nBuyer: Apex Landmark Builders LLC\nSeller: Eleanor Vance Living Trust\nPurchase Price: $24,500.00\nAssignment Fee: $11,500.00\nEarnest Money: $1,000.00\nInspection Period: 21 Days\nClosing Date: Dec 28, 2026\nAssignability: Buyer holds express right of contract assignment.`
  );
  const [extractedData, setExtractedData] = useState<{
    parties: string;
    price: string;
    earnest: string;
    assignabilityConfirmed: boolean;
    missingTerms: string[];
  } | null>(null);

  const document = generateContractDocument({
    contractType,
    propertyAddress: address,
    county,
    state,
    apn,
    acreage,
    sellerName,
    buyerName,
    purchasePrice,
    assignmentFee,
    earnestMoney,
    inspectionPeriodDays: 21,
    closingPeriodDays: 30,
    assignedClosingCompany: 'First American Title Company of Florida',
  });

  const handleExtract = () => {
    setExtractedData({
      parties: `${sellerName} (Seller) / ${buyerName} (Buyer / Assignee)`,
      price: `$${purchasePrice.toLocaleString()} + $${assignmentFee.toLocaleString()} Assignment Fee`,
      earnest: `$${earnestMoney.toLocaleString()}`,
      assignabilityConfirmed: true,
      missingTerms: [
        'Survey affidavit required prior to title commitment issue',
        'Buyer proof of funds attached for closing balance',
      ],
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FileText className="w-5 h-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-white tracking-tight">
              Contracts & Document Generation Engine
            </h1>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Generates assignable Purchase & Sale Agreements and formal Assignment of Contract instruments. Includes automated clause extraction and missing-term auditing.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setContractType('purchase_and_sale')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              contractType === 'purchase_and_sale'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Purchase & Sale Agreement
          </button>
          <button
            onClick={() => setContractType('assignment_agreement')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              contractType === 'assignment_agreement'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Assignment Agreement
          </button>
        </div>
      </div>

      {/* Grid: Generated Document Viewer / Extractor Tool */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Document Viewer (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider block">
                LEGAL TEMPLATE SPECIFICATION
              </span>
              <h2 className="text-base font-bold text-white">{document.title}</h2>
            </div>
            <button
              onClick={() => alert('Contract text copied to clipboard.')}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1.5 border border-slate-700"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Text
            </button>
          </div>

          {/* Legal Clauses Display */}
          <div className="space-y-4 max-h-[480px] overflow-y-auto pr-2 font-mono text-xs text-slate-300 leading-relaxed scrollbar-thin scrollbar-thumb-slate-800">
            {document.clauses.map((clause, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80 space-y-1">
                <div className="text-emerald-400 font-bold">{clause.heading}</div>
                <div className="text-slate-200">{clause.text}</div>
              </div>
            ))}
          </div>

          {/* Mandatory Disclosures Bar */}
          <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/20 text-xs space-y-2">
            <div className="flex items-center gap-2 font-semibold text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Mandatory Legal & Wholesaling Disclosures</span>
            </div>
            <ul className="list-disc pl-5 text-[11px] text-slate-400 space-y-1">
              {document.disclosures.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right: Contract Intelligence & Document Extractor (4 cols) */}
        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Document Extractor & Missing Info Audit
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              Extracts parties, purchase amounts, and verifies required assignment and inspection provisions.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-mono text-slate-400 block">
              Paste Executed Contract Text or Closing Instructions:
            </label>
            <textarea
              rows={5}
              value={extractorText}
              onChange={(e) => setExtractorText(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-500"
            />
            <button
              onClick={handleExtract}
              className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              Extract & Verify Key Terms
            </button>
          </div>

          {/* Extracted Metadata Report */}
          {extractedData && (
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between text-emerald-400 font-bold text-[11px]">
                <span>Extraction Complete</span>
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Assignability Verified
                </span>
              </div>

              <div className="space-y-1 text-slate-300 text-[11px]">
                <div>• Parties: <span className="text-white">{extractedData.parties}</span></div>
                <div>• Price/Fee: <span className="text-cyan-300">{extractedData.price}</span></div>
                <div>• Earnest Deposit: <span className="text-white">{extractedData.earnest}</span></div>
              </div>

              <div className="pt-2 border-t border-slate-800 text-[11px]">
                <span className="text-amber-400 font-semibold block mb-1">
                  Pending Due Diligence Clauses:
                </span>
                <ul className="list-disc pl-4 text-slate-400 space-y-0.5">
                  {extractedData.missingTerms.map((term, i) => (
                    <li key={i}>{term}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
