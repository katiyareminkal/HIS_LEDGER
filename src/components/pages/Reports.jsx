import React from 'react';

const Reports = () => {
  const handleDownloadIndividual = () => {
    console.log('Download Individual Reports');
    // Your logic here
  };

  const handleDownloadMultiple = () => {
    console.log('Download Multiple Reports');
    // Your logic here
  };

  return (
    <div className="flex flex-col items-center min-h-screen bg-gray-100 p-6">
      <h1 className="text-2xl font-bold text-gray-800 mb-6 ">Reports</h1>

      <div className="bg-white shadow-lg rounded-lg p-6 w-full max-w-xl">
        <h2 className="text-2xl font-semibold text-gray-800 mb-4">Download</h2>

        <div className="flex gap-4">
          <button
            onClick={handleDownloadIndividual}
            className="flex-1 bg-black text-white py-2 rounded-lg hover:bg-gray-500 transition duration-200"
          >
            Individual Reports
          </button>

          <button
            onClick={handleDownloadMultiple}
            className="flex-1 bg-gray-500 text-white py-2 rounded-lg hover:bg-black transition duration-200"
          >
            Multiple Reports
          </button>
        </div>
      </div>
    </div>
  );
};

export default Reports;
