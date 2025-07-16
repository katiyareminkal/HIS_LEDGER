import React from 'react';

export default function MainContent({ active }) {
  return (
    <div className="flex-1 p-6">
      <h2 className="text-lg font-semibold mb-4">{active}</h2>
      
      <div className="mt-4 flex items-center gap-2">
        <label className="font-bold">Period</label>
        <input type="text" className="border px-2 py-1 rounded" placeholder="Range" />
      </div>
    </div>
  );
}
