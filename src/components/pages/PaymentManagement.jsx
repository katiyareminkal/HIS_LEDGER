import React from 'react';

const PaymentManagement = () => {
  const handleUpdatePayment = () => {
    console.log('Update Payment Online');
    // Add logic here
  };

  const handleDownload = () => {
    console.log('Download Payments');
    // Add logic here
  };

  const handleUpload = () => {
    console.log('Upload Payments');
    // Add logic here
  };

  return (
    <div className="p-6 min-h-screen bg-gray-100">
      {/* Heading */}
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Payment Management</h1>

      {/* Buttons Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Update Payment */}
        <div className="bg-white shadow-md rounded-lg p-4 flex items-center justify-center">
          <button
            onClick={handleUpdatePayment}
            className="w-full border-black border-2 text-black py-2 rounded-md hover:bg-black hover:text-white transition"
          >
            Update Payment Online
          </button>
        </div>

        {/* Download */}
        <div className="bg-white shadow-md rounded-lg p-4 flex items-center justify-center">
          <button
            onClick={handleDownload}
            className="w-full bg-gray-500 text-white py-2 rounded-md hover:bg-black transition"
          >
            Download Payments
          </button>
        </div>

        {/* Upload */}
        <div className="bg-white shadow-md rounded-lg p-4 flex items-center justify-center">
          <button
            onClick={handleUpload}
            className="w-full bg-black text-white py-2 rounded-md hover:bg-gray-500 transition"
          >
            Upload Payments
          </button>
        </div>
      </div>

      {/* Updated Payments Table Placeholder */}
      <div className="bg-gray-200 rounded-lg p-4 min-h-[300px] shadow-inner">
        <h2 className="text-xl font-semibold text-gray-700 mb-2">Updated Payments</h2>
        <p className="text-gray-600">Table will be rendered here...</p>
      </div>
    </div>
  );
};

export default PaymentManagement;
