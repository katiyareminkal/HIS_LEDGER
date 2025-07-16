import React, { useState } from 'react';

const ReferenceTables = () => {
  const [selectedFile, setSelectedFile] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setSelectedFile(file);
  };

  const handleUpload = () => {
    alert('Upload logic goes here');
  };

  const handleDownload = () => {
    alert('Download triggered');
  };

  return (
    <div className="w-full px-6 py-6">
      <h2 className="text-2xl font-semibold mb-6">Reference Tables</h2>

      {/* Upload and Download Cards */}
      <div className="flex flex-wrap gap-6 mb-8">
        {/* Upload Data Card */}
        <div className="bg-white rounded-xl shadow-md p-6 w-full md:w-[48%]">
          <h3 className="text-xl font-semibold mb-4">Upload Data</h3>

          <p className="text-sm text-gray-600 mb-4">
            {selectedFile ? selectedFile.name : 'No file chosen'}
          </p>

          <div className="flex flex-wrap gap-4 mt-2">
            <label className="bg-gray-500 text-white px-4 py-2 rounded cursor-pointer hover:bg-black">
              Choose File
              <input
                type="file"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              onClick={handleUpload}
              className="bg-black text-white px-6 py-2 rounded hover:bg-gray-500"
            >
              Upload
            </button>
          </div>
        </div>

        {/* Download Data Card */}
        <div className="bg-white rounded-xl shadow-md p-6 w-full md:w-[48%]">
          <h3 className="text-xl font-semibold mb-12">Download Data</h3>

          <button
            onClick={handleDownload}
            className="w-full bg-black text-white px-6 py-2 rounded hover:bg-gray-800"
          >
            Download
          </button>
        </div>
      </div>

      {/* Table Display Section */}
      <div className="bg-gray-200 rounded-lg p-4 min-h-[300px] shadow-inner">
        <p className="text-gray-600 text-center">
          Reference table data will appear here.
        </p>
      </div>
    </div>
  );
};

export default ReferenceTables;
