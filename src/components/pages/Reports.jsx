import React from 'react';
import { FileSpreadsheet, Files, Download } from 'lucide-react';

const Reports = () => {
  const handleDownloadIndividual = () => {
    alert('Individual report export is ready to be connected to your desired template.');
  };

  const handleDownloadMultiple = () => {
    alert('Batch report export is ready to be connected to your desired template.');
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Reports Center</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Generate single-doctor statements or bundled multi-doctor payout summaries.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
        <div className="brand-card brand-card-hover p-7 flex flex-col justify-between">
          <div>
            <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">Individual Reports</h2>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
              Export a detailed referral breakdown for a specific doctor, PRO, or billing period.
            </p>
          </div>
          <button
            onClick={handleDownloadIndividual}
            className="brand-btn-primary mt-6 w-full py-2.5 text-sm inline-flex items-center justify-center gap-2"
          >
            <Download className="h-4 w-4" />
            Download Individual Report
          </button>
        </div>

        <div className="brand-card brand-card-hover p-7 flex flex-col justify-between">
          <div>
            <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <Files className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">Multiple Reports</h2>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
              Bundle all matched doctors, overdue ledgers, and PRO summaries into one workbook.
            </p>
          </div>
          <button
            onClick={handleDownloadMultiple}
            className="brand-btn-secondary mt-6 w-full py-2.5 text-sm inline-flex items-center justify-center gap-2"
          >
            <Download className="h-4 w-4" />
            Download Multiple Reports
          </button>
        </div>
      </div>
    </div>
  );
};

export default Reports;
