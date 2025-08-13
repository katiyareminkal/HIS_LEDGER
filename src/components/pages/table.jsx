


/*   const handleApproveAll = async () => {
    const collectionMap = {
      doctor: 'DoctorMaster',
      discount: 'specialDiscountMaster',
      pro: 'PRO',
      ReferringDoctors: 'uploads', // Fixed collection name
    };

    const collectionName = collectionMap[activeTab];
    if (!collectionName) {
      alert('Approve All not supported for this tab');
      return;
    }

    let dataToApprove = [];

    if (activeTab === 'doctor') {
      dataToApprove = doctorMappingData;
    } else if (activeTab === 'discount') {
      dataToApprove = specialDiscountData;
    } else if (activeTab === 'pro') {
      dataToApprove = proUpdateData;
    } else if (activeTab === 'ReferringDoctors') {
      dataToApprove = referringDoctorUpdateData;
    }

    const batch = writeBatch(db);
    const updatedIds = [];

    for (const row of dataToApprove) {
      const docRefItem = doc(db, collectionName, row.id);
      const updateData = {};

      if (activeTab === 'ReferringDoctors') {
        if (row['Referring Doctor_new']) {
          updateData['Referring Doctor'] = row['Referring Doctor_new'];
          updateData['Referring Doctor_new'] = deleteField();
          updateData.require_approval = false;
          updateData.referringDoctorNameAddedByName = row.referringDoctorNameAddedByName || '';
          updateData.referringDoctorNameAddedByUid = row.referringDoctorNameAddedByUid || '';
          batch.update(docRefItem, updateData);
          updatedIds.push(row.id);
        }
      } else {
        let hasChanges = false;

        for (const key in row) {
          if (key.endsWith('_new')) {
            const originalKey = key.replace('_new', '');
            updateData[originalKey] = row[key];
            updateData[key] = deleteField();
            hasChanges = true;
          }
        }

        if (hasChanges || row.require_approval === true) {
          updateData.require_approval = false;
          batch.update(docRefItem, updateData);
          updatedIds.push(row.id);
        }
      }
    }

    if (updatedIds.length === 0) {
      alert('✅ No entries to approve');
      return;
    }

    try {
      await batch.commit();

      if (activeTab === 'doctor') {
        setDoctorMappingData(prev => prev.filter(row => !updatedIds.includes(row.id)));
      } else if (activeTab === 'discount') {
        setSpecialDiscountData(prev => prev.filter(row => !updatedIds.includes(row.id)));
      } else if (activeTab === 'pro') {
        setProUpdateData(prev => prev.filter(row => !updatedIds.includes(row.id)));
      } else if (activeTab === 'ReferringDoctors') {
        setreferringDoctorUpdateData(prev => prev.filter(row => !updatedIds.includes(row.id)));
      }

      alert(`✅ Approved ${updatedIds.length} entries`);
    } catch (err) {
      console.error('Batch approval failed:', err);
      alert('❌ Error approving entries');
    }
  }; */

const renderTable = () => {
    const filtered = filterData();
    const baseColumns  = [
      { key: '#', label: 'Sr.No' },
      { key: 'Patient ID', label: 'Patient ID' },
      { key: 'Patient Name', label: 'Patient Name' },
      { key: 'Referring Doctor', label: 'Referring Doctor' },
      { key: 'Doctor', label: 'Doctor' },
      { key: 'PRO', label: 'PRO Name' },
      { key: 'Notes', label: 'Notes' },
      { key: 'RMP', label: 'RMP' },
      { key: 'Items', label: 'Items' },
      { key: 'Billable Items', label: 'Billable Items' },
      { key: 'Visit Description', label: 'Procedure' },
      { key: 'Total Price', label: 'Price' },
      { key: 'Total Discount Amount', label: 'Dis' },
      { key: 'Total Net Price', label: 'Net' },
      { key: 'INCENTIVE_GROUP', label: 'Doctor Group' },
      { key: 'discountPrice', label: 'S. Dis Master' },
      { key: 'sDisPayable', label: 'S. Dis Payable' },
      { key: 'userSDis', label: 'Adjustment' },
      { key: 'difference', label: 'New Payable' },
      { key: 'status', label: 'Status' },
      { key: 'Visit Date Time', label: 'Date' },
      { key: 'action', label: 'Action' },
    ];
  
    const columns = [...baseColumns];
  
    if (activeTab === 'unmatched') {
      columns.push({ key: 'mapBillableItems', label: 'Map Billable Items' });
    }
     if (activeTab === 'unmatchedDoctor') {
      columns.push({ key: 'mapDoctors', label: 'Map Doctors' });
    }
    if (activeTab === 'matched') {
      const actionIndex = columns.findIndex(col => col.key === 'action');
      if (actionIndex > 0) {
        columns.splice(actionIndex, 0, { key: 'assignDoctor', label: 'Assigning Doctor' });
      }
    }
    
  
    return (
      <div className="overflow-auto max-h-[600px] rounded text-xs relative">
        <div>
          {(activeTab === 'unmatched' || activeTab === 'unmatchedDoctor') && (
            <button
              onClick={downloadUnmatchedSummary}
              className="flex items-center px-4 py-2 rounded bg-black text-white mb-5 hover:bg-black ml-2"
            >
              <Download className="w-4 h-4 mr-2" />
              Download Unmatched Doctors & Billable Items
            </button>
          )}
        </div>
        <table className="min-w-full border">
          
  
  <thead className="bg-gray-300 sticky top-0 text-sm">
    <tr>
      {columns.map(col => {
        // Check if filter is applied to this column
        const hasActiveFilter = filters && filters[col.key] && filters[col.key].length > 0;
        
        return (
          <th 
            key={col.key} 
            className={`border px-3 py-2 transition-colors duration-200 ${
              hasActiveFilter ? 'bg-blue-100 border-blue-300' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="truncate font-medium">{col.label}</span>
              {col.key !== 'action' && (
                <Filter
                  className={`w-3 h-3 cursor-pointer ml-2 transition-colors duration-200 ${
                    hasActiveFilter 
                      ? 'text-blue-600 hover:text-blue-800' 
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                  onClick={() => handleFilterClick(col.key)}
                />
              )}
            </div>
          </th>
        );
      })}
    </tr>
  </thead>
  
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan="21" className="text-center py-4 text-gray-500">
                  No data in this category.
                </td>
              </tr>
            ) : (
              filtered.slice(0, visibleCount).map((doc) => {
                const serialNo = doc['#'] || '-';
                const items = doc.discountDetails || [];
                const userSDis = editing[doc.id] ?? doc.userSDis ?? '';
                const sDisPayable = doc.sDisPayable ?? 0;
                const approved = doc.approved ?? false;
                const difference = approved ? (doc.userSDis || 0) + sDisPayable : sDisPayable;
                const date = doc['Visit Date Time'] ?? '';
  
                const status = doc.status || '-';
                
  
                return (
                  <tr key={doc.id}>
                    <td className="border px-2 py-1">{serialNo}</td>
                    <td className="border px-2 py-1">{doc['Patient ID']}</td>
                    <td className="border px-2 py-1">{doc['Patient Name']}</td>
                    <td className="border px-2 py-1">
                      {activeTab === 'empty' ? (
                        <input
                          type="text"
                          value={editedRefDoctors[doc.id] ?? doc['Referring Doctor'] ?? ''}
                          onChange={(e) => handleRefDoctorChange(doc.id, e.target.value)}
                          className="w-40 border rounded px-2 py-1 text-xs"
                        />
                      ) : (
                        doc['Referring Doctor'] || '-'
                      )}
                    </td>
                    <td className="border px-2 py-1">{doc['Doctor']}</td>
                    <td className="border px-2 py-1">
    {activeTab === 'self' ? (
      <input
        type="text"
        value={editedPRO[doc.id] ?? doc['PRO_new'] ?? doc['PRO'] ?? ''}
        onChange={(e) =>
          setEditedPRO((prev) => ({
            ...prev,
            [doc.id]: e.target.value,
          }))
        }
        className="w-28 border rounded px-2 py-1 text-xs"
        placeholder="Enter PRO"
      />
    ) : (
      doc['PRO_new'] || doc['PRO'] || 'NA'
    )}
  </td>
  
  
                    <td className="border px-2 py-1 whitespace-pre-wrap break-words">{doc['Notes'] || '-'}</td>
                    <td className="border px-2 py-1">
    {(activeTab === 'self' || activeTab === 'empty') ? (
      <input
        type="text"
        value={editedRMP[doc.id] ?? doc['RMP'] ?? ''}
        onChange={(e) =>
          setEditedRMP((prev) => ({
            ...prev,
            [doc.id]: e.target.value,
          }))
        }
        className="w-28 border rounded px-2 py-1 text-xs"
      />
    ) : (
      doc['RMP'] || '-'
    )}
  </td>
  
                    <td className="border px-2 py-1">{doc['# billable items']}</td>
                    <td className="border px-2 py-1">{doc['Billable Items']}</td>
                    <td className="border px-2 py-1">{doc['Visit Description']}</td>
                    <td className="border px-2 py-1">{doc['Total Price']}</td>
                    <td className="border px-2 py-1">{Math.floor(doc['Total Discount Amount'] || 0)}</td>
                    <td className="border px-2 py-1">{Math.floor(doc['Total Net Price'] || 0)}</td>
                    <td className="border px-2 py-1">{doc['INCENTIVE_GROUP']}</td>
                    <td className="border px-2 py-1">{doc.discountPrice === null ? '0' : doc.discountPrice}</td>
                    <td className="border px-2 py-1">{Math.floor(doc.sDisPayable === null ? 'N/A' : doc.sDisPayable)}</td>
  
                    {activeTab === 'matched' || activeTab === 'delayCashier' || activeTab === 'delayProToDoctor' ? (
                      <>
                        <td className="border px-2 py-1">
                          <input
                            type="number"
                            value={userSDis}
                            onChange={(e) => handleInputChange(doc.id, e.target.value)}
                            className="w-20 border rounded px-1 py-0.5"
                          />
                        </td>
                        <td className="border px-2 py-1">{Math.floor(difference)}</td>
                        <td className="border px-2 py-1">{''}</td>
                        <td className="border px-2 py-1">{date}</td>
                        {activeTab === 'matched' && (
    <td className="border px-2 py-1 relative z-50">
      <Select
        className="text-xs w-64"
        classNamePrefix="react-select"
        styles={{
          control: (base) => ({
            ...base,
            minHeight: '36px',
            fontSize: '14px',
          }),
          option: (base) => ({
            ...base,
            fontSize: '14px',
            padding: '10px',
          }),
          menu: base => ({ ...base, zIndex: 9999 }),
          menuPortal: base => ({ ...base, zIndex: 9999 }),
        }}
        menuPortalTarget={document.body}
        
        options={assigningDoctors.map(doctor => ({
          label: doctor.name,
          value: doctor.assignId,
        }))}
  
        value={
    // If DB doctor exists and no local change, show DB value
    !selectedAssigningDoctorMapping[doc.id] && doc.assignedDoctorId
      ? {
          label:
            assigningDoctors.find(
              d => d.assignId === doc.assignedDoctorId
            )?.name || '',
          value: doc.assignedDoctorId,
        }
      // Else show local mapping if present
      : selectedAssigningDoctorMapping[doc.id]
      ? {
          label:
            assigningDoctors.find(
              d => d.assignId === selectedAssigningDoctorMapping[doc.id]
            )?.name || '',
          value: selectedAssigningDoctorMapping[doc.id],
        }
      : null
  }
  
  
        onChange={option =>
          handleAssigningDoctorChange(doc.id, option?.value || '')
        }
        placeholder="Select Doctor"
        isClearable
        menuPosition="fixed"
      />
    </td>
                        )}
  
                        <td className="border px-2 py-1">
                          {activeTab === 'matched' ? (
                            <button
                              onClick={() => handleSaveSDis(doc)}
                              className="bg-black text-white px-2 py-1 rounded text-xs hover:bg-black"
                            >
                              Save
                            </button>
                          ) : (
                            '-'
                          )}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="border px-2 py-1">-</td>
                        <td className="border px-2 py-1">-</td>
                        <td className="border px-2 py-1">{status}</td>
                        <td className="border px-2 py-1">{date}</td>
                        <td className="border px-2 py-1">
    {(activeTab === 'empty' || activeTab === 'self') ? (
      <button
        onClick={() => {
          if (activeTab === 'empty') {
            handleSaveRefDoctor(doc);
          } else if (activeTab === 'self') {
            handleSaveRMP(doc);
          }
        }}
        className="bg-black text-white px-2 py-1 rounded text-xs hover:bg-blue-700"
      >
        Save
      </button>
    ) : (
      '-'
    )}
                        </td>
  
                        {activeTab === 'unmatched' && (
    <td className="border px-2 py-1 relative z-50"> {/* relative to position portal properly */}
      <div className="z-50">
        <Select
          className="text-xs z-50"
          classNamePrefix="react-select"
          styles={{
            menuPortal: (base) => ({ ...base, zIndex: 9999 }),
            menu: (base) => ({ ...base, zIndex: 9999 }),
          }}
          menuPortalTarget={document.body}
          options={specialDiscountItems.map(item => ({
            label: `${item.Name} (${item.Modalties})`,
            value: item.UniqueId,
          }))}
          value={
            specialDiscountItems.find(
              item => item.UniqueId === selectedMapping[doc.id]
            )
              ? {
                  label: `${specialDiscountItems.find(
                    item => item.UniqueId === selectedMapping[doc.id]
                  ).Name} (${specialDiscountItems.find(
                    item => item.UniqueId === selectedMapping[doc.id]
                  ).Modalities})`,
                  value: selectedMapping[doc.id],
                }
              : null
          }
          onChange={(selectedOption) =>
            handleUnmatchedMappingChange(doc.id, selectedOption?.value || '')
          }
          placeholder="Select Match"
          isClearable
          menuPosition="fixed" // optional: avoids scroll clipping
        />
  
        <button
    className="mt-1 px-3 py-1 text-xs bg-black text-white rounded hover:bg-gray-800 transition"
    onClick={() => openAddNewModal(doc)}
  >
    + Add as New
  </button>
  
  
        {selectedMapping[doc.id] && (
          <button
            className="mt-1 px-3 py-1 text-xs bg-black text-white rounded hover:bg-gray-800 transition"
            onClick={() => handleApplyMapping(doc)}
          >
            Apply
          </button>
        )}
      </div>
    </td>
  )}
  {activeTab === 'unmatchedDoctor' && (
    <td className="border px-2 py-1 relative z-50">
     <Select
    className="text-xs w-64" // Wider dropdown
    classNamePrefix="react-select"
    styles={{
      control: (base) => ({
        ...base,
        minHeight: '36px',
        fontSize: '14px',
      }),
      option: (base) => ({
        ...base,
        fontSize: '14px',
        padding: '10px',
      }),
      menu: base => ({ ...base, zIndex: 9999 }),
      menuPortal: base => ({ ...base, zIndex: 9999 }),
    }}
    menuPortalTarget={document.body}
    options={doctorMasterList.map(doctor => ({
      label: doctor["DR.NAME  "],
      value: doctor.UniqueId,
    }))}
    value={
      selectedDoctorMapping[doc.id]
        ? {
            label:
              doctorMasterList.find(d => d.UniqueId === selectedDoctorMapping[doc.id])?.["DR.NAME  "] || '',
            value: selectedDoctorMapping[doc.id],
          }
        : null
    }
    onChange={option => handleDoctorMappingChange(doc.id, option?.value || '')}
    placeholder="Select Doctor"
    isClearable
    menuPosition="fixed"
  />
  
  
  
      <button
        className="mt-1 px-3 py-1 text-xs bg-black text-white rounded hover:bg-gray-800 transition"
        onClick={() => openAddNewDoctorModal(doc)}
      >
        + Add New Doctor
      </button>
  
      {selectedDoctorMapping[doc.id] && (
        <button
          className="mt-1 ml-2 px-3 py-1 text-xs bg-black text-white rounded hover:bg-gray-800 transition"
          onClick={() => handleApplyDoctorMapping(doc)}
        >
          Apply
        </button>
      )}
    </td>
  )}
  
  
                      </>
                    )}
                  </tr>
                );
              })
              
            )}
            {visibleCount < filtered.length && (
    <tr>
      <td colSpan={columns.length} className="text-center py-4">
        <button
          onClick={() => setVisibleCount(prev => prev + 20)}
          className="bg-black text-white px-4 py-2 rounded hover:bg-gray-800"
        >
          Load More
        </button>
      </td>
    </tr>
  )}
  
  
          </tbody>
        </table>
      </div>
    );
  };