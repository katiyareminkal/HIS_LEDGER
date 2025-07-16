import React, { useState } from 'react';

const DataInput = () => {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1); // 1-based month

  const [file, setFile] = useState(null);

  const handleDownload = () => {
    alert(`Downloading ${selectedPeriod} data...`);
    // TODO: Add download logic here
  };

  const handleFileUpload = () => {
    if (!file) {
      alert('Please select a file to upload.');
      return;
    }
    alert(`Uploading ${file.name}...`);
    // TODO: Add upload logic here
  };

  return (
  <div className="p-6 bg-gray-100 h-screen">
    {/* Header with date range selector */}
    <div className="flex justify-between items-center mb-6">
      <h1 className="text-2xl font-bold text-gray-800">Data Input</h1>
      
      {/* Date range selector */}
      <div className="flex items-center gap-4">
  {/* Year Select */}
  <select
    value={selectedYear}
    onChange={(e) => setSelectedYear(e.target.value)}
    className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
  >
    {Array.from({ length: new Date().getFullYear() - 2020 + 1 }, (_, i) => {
      const year = 2020 + i;
      return (
        <option key={year} value={year}>
          {year}
        </option>
      );
    })}
  </select>

  {/* Month Select */}
  <select
    value={selectedMonth}
    onChange={(e) => setSelectedMonth(e.target.value)}
    className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring focus:ring-blue-500"
  >
    {[
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ].map((month, index) => (
      <option key={index} value={index + 1}>
        {month}
      </option>
    ))}
  </select>
</div>

    </div>

    {/* Cards Grid */}
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

      {/* Upload Card */}
      <div className="bg-white shadow-md rounded-xl p-6">
        <h2 className="text-xl font-semibold mb-4">Upload Data</h2>
        <p className="text-sm text-gray-600 mb-8">
          {file ? `Selected: ${file.name}` : 'No file chosen'}
        </p>
        <div className="flex items-center gap-4 mt-2">
          <label className="bg-gray-500 text-white px-4 py-2 rounded cursor-pointer hover:bg-black">
            Choose File
            <input
              type="file"
              onChange={(e) => setFile(e.target.files[0])}
              className="hidden"
            />
          </label>

          <button
            onClick={handleFileUpload}
            className="bg-black text-white px-4 py-2 rounded hover:bg-gray-500"
          >
            Upload
          </button>
        </div>
      </div>

      {/* Download Card */}
      <div className="bg-white shadow-md rounded-xl p-6">
        <h2 className="text-xl font-semibold mb-15">Download Data</h2>
        <button
          onClick={handleDownload}
          className="bg-black text-white px-4 py-2 rounded hover:bg-gray-700 w-full"
        >
          Download
        </button>
      </div>
    </div>
  </div>
);

};

export default DataInput;
