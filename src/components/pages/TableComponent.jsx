import React from "react";
import Select from "react-select";
import { Download, Filter } from "lucide-react"; // Assuming icons are imported from a separate file

const TableComponent = ({
  activeTab,
  filters,
  filterData,
  handleSort,
  getSortIcon,
  handleFilterClick,
  downloadUnmatchedSummary,
  proNames,
  rmpNames,
  editedPRO,
  setEditedPRO,
  editedRMP,
  setEditedRMP,
  editedRefDoctors,
  handleRefDoctorChange,
  editedSDisPayable,
  setEditedSDisPayable,
  editing,
  handleInputChange,
  remarksEditing,
  setRemarksEditing,
  currentUserInfo,
  assigningDoctors,
  selectedAssigningDoctorMapping,
  handleAssigningDoctorChange,
  handleSaveSDis,
  handleSaveRefDoctor,
  handleSaveRMP,
  handledelete,
  specialDiscountItems,
  selectedMapping,
  handleUnmatchedMappingChange,
  openAddNewModal,
  handleApplyMapping,
  doctorMasterList,
  selectedDoctorMapping,
  handleDoctorMappingChange,
  openAddNewDoctorModal,
  handleApplyDoctorMapping,
  visibleCount,
  setVisibleCount,
  editedAdjustment,
  editedAdjRemarks,
  setEditedAdjustment,
  setLatestAssignId,
  calculateLatestAssignId,
  setShowAddDoctorModal,
}) => {
  // Column definitions
  const baseColumns = [
    { key: "#", label: "Sr.No" },
    { key: "Patient ID", label: "Patient ID" },
    { key: "Patient Name", label: "Patient Name" },
    { key: "Referring Doctor", label: "Referring Doctor" },
    { key: "Doctor", label: "Doctor" },
    { key: "Hospital", label: "Hospital Name" },
    { key: "PRO", label: "PRO Name" },
    { key: "Notes", label: "Notes" },
    { key: "RMP", label: "RMP" },
    { key: "Items", label: "Items" },
    { key: "Billable Items", label: "Billable Items" },
    { key: "Visit Description", label: "Procedure" },
    { key: "Total Price", label: "Price" },
    { key: "Total Discount Amount", label: "Dis" },
    { key: "Total Net Price", label: "Net" },
    { key: "INCENTIVE_GROUP", label: "Doctor Group" },
    { key: "discountPrice", label: "S. Dis Master" },
    { key: "sDisPayable", label: "S. Dis Payable" },
    { key: "userSDis", label: "Adjustment" },
    { key: "adjustmentRemarks", label: "Adjustment Remarks" },
    { key: "rejected", label: "Approval Status" },
    { key: "difference", label: "New Payable" },
    { key: "status", label: "Status" },
    { key: "Visit Date Time", label: "Date" },
    // ❌ Removed assignDoctor from baseColumns
  ];

  // Conditionally add columns
  const columns = [
    ...baseColumns,
    ...(activeTab === "matched" || activeTab === "self" || activeTab === "empty"
      ? [{ key: "assignDoctor", label: "Assigning Doctor" }]
      : []),
    { key: "action", label: "Action" },
    ...(activeTab === "unmatched"
      ? [{ key: "mapBillableItems", label: "Map Billable Items" }]
      : []),
    ...(activeTab === "unmatchedDoctor"
      ? [{ key: "mapDoctors", label: "Map Doctors" }]
      : []),
  ];

  const filteredData = filterData();

  // Common styles for Select components
  const selectStyles = {
    control: (base, state) => ({
      ...base,
      minHeight: "40px",
      fontSize: "14px",
      border: "2px solid #e5e7eb",
      borderRadius: "8px",
      boxShadow: state.isFocused ? "0 0 0 3px rgba(59, 130, 246, 0.1)" : "none",
      "&:hover": { borderColor: "#3b82f6" },
    }),
    option: (base, state) => ({
      ...base,
      fontSize: "14px",
      padding: "12px 16px",
      backgroundColor: state.isSelected
        ? "#3b82f6"
        : state.isFocused
        ? "#eff6ff"
        : "white",
      color: state.isSelected ? "white" : "#374151",
    }),
    menu: (base) => ({
      ...base,
      zIndex: 9999,
      borderRadius: "8px",
      boxShadow:
        "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
    }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  };

  // Render table header
  const renderHeader = () => (
    <thead className="bg-gradient-to-r from-slate-700 to-slate-800 sticky top-0 z-40">
      <tr>
        {columns.map((col) => {
          const hasActiveFilter = filters?.[col.key]?.length > 0;
          const isActionColumn = [
            "action",
            "mapBillableItems",
            "mapDoctors",
            "assignDoctor",
          ].includes(col.key);

          return (
            <th
              key={col.key}
              className={`px-4 py-4 text-left font-semibold text-white text-sm border-r border-slate-600 last:border-r-0 transition-all duration-300 ${
                hasActiveFilter
                  ? "bg-gradient-to-r from-blue-600 to-blue-700 shadow-lg"
                  : ""
              }`}
            >
              <div className="flex items-center justify-between min-w-0">
                <span className="truncate font-medium tracking-wide">
                  {col.label}
                </span>
                {!isActionColumn && (
                  <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                    <button
                      onClick={() => handleSort(col.key)}
                      className="transition-all duration-200 hover:scale-110"
                      title={`Sort by ${col.label}`}
                    >
                      {getSortIcon(col.key)}
                    </button>
                    <Filter
                      className={`w-4 h-4 cursor-pointer transition-all duration-200 ${
                        hasActiveFilter
                          ? "text-blue-200 hover:text-white drop-shadow-md"
                          : "text-slate-300 hover:text-white"
                      }`}
                      onClick={() => handleFilterClick(col.key)}
                      title={`Filter by ${col.label}`}
                    />
                  </div>
                )}
              </div>
            </th>
          );
        })}
      </tr>
    </thead>
  );

  // Render no data message
  const renderNoData = () => (
    <tr>
      <td colSpan={columns.length} className="text-center py-12 text-gray-500">
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
            <svg
              className="w-8 h-8 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </div>
          <p className="text-lg font-medium text-gray-600">No data available</p>
          <p className="text-sm text-gray-400">
            Try adjusting your filters or check back later
          </p>
        </div>
      </td>
    </tr>
  );

  // Render status badge
  const renderStatus = (status) => (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
        status === "Approved"
          ? "bg-green-100 text-green-800"
          : status === "Pending"
          ? "bg-yellow-100 text-yellow-800"
          : status === "Rejected"
          ? "bg-red-100 text-red-800"
          : "bg-gray-100 text-gray-800"
      }`}
    >
      {status}
    </span>
  );

  // Render date with icon
  const renderDate = (date) =>
    date && (
      <div className="flex items-center">
        <svg
          className="w-4 h-4 text-gray-400 mr-2"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 002 2z"
          />
        </svg>
        {date}
      </div>
    );

  // Render action button
  const renderActionButton = (doc, tab) => {
    if (["matched", "empty", "self", "flagged"].includes(tab)) {
      const isFlagged = tab === "flagged";
      return (
        <button
          onClick={() => {
            if (tab === "matched") handleSaveSDis(doc);
            else if (tab === "empty") handleSaveRefDoctor(doc);
            else if (tab === "self") handleSaveRMP(doc);
            else if (tab === "flagged") handledelete(doc);
          }}
          className={`inline-flex items-center px-4 py-2 rounded-lg font-medium text-sm shadow-md transform hover:scale-[1.02] transition-all duration-200 
            ${
              tab === "matched"
                ? "bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white"
                : isFlagged
                ? "bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white"
                : "bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white"
            }`}
        >
          {isFlagged ? (
            // 🗑️ Delete icon
            <svg
              className="w-4 h-4 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          ) : (
            // ✅ Save check icon
            <svg
              className="w-4 h-4 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          )}
          {isFlagged ? "Delete" : "Save"}
        </button>
      );
    }
    return <span className="text-gray-400">-</span>;
  };

  // Render table rows
  const renderRows = () =>
    filteredData.slice(0, visibleCount).map((doc, index) => {
      const serialNo = doc["#"] || "-";
      const userSDis = editing[doc.id] ?? doc.userSDis ?? "";
      const sDisPayable = doc.sDisPayable ?? 0;
      const approved = doc.approved ?? false;
      const difference = approved
        ? (doc.userSDis || 0) + sDisPayable
        : sDisPayable;
      const date = doc["Visit Date Time"] ?? "";
      const status = doc.status || "-";

      return (
        <tr
          key={doc.id}
          className={`
    hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 transition-all duration-200
    ${
      doc.rejected
        ? "bg-red-100"
        : doc.approved === false
        ? "bg-yellow-100"
        : index % 2 === 0
        ? "bg-white"
        : "bg-gray-50/30"
    }
  `}
        >
          <td className="px-4 py-3 text-sm text-gray-700 font-medium border-r border-gray-100">
            {serialNo}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {doc["Patient ID"]}
          </td>
          <td className="px-4 py-3 text-sm font-medium text-gray-800 border-r border-gray-100">
            {doc["Patient Name"]}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {activeTab === "empty" ? (
              <input
                type="text"
                value={
                  editedRefDoctors[doc.id] ?? doc["Referring Doctor"] ?? ""
                }
                onChange={(e) => handleRefDoctorChange(doc.id, e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                placeholder="Enter referring doctor..."
              />
            ) : (
              <span className="text-gray-700">
                {doc["Referring Doctor"] || "-"}
              </span>
            )}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {doc["Doctor"]}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {doc["Hospital"]}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {["self", "matched"].includes(activeTab) ? (
              <select
                value={editedPRO[doc.id] ?? doc["PRO_new"] ?? doc["PRO"] ?? ""}
                onChange={(e) =>
                  setEditedPRO((prev) => ({
                    ...prev,
                    [doc.id]: e.target.value,
                  }))
                }
                className="w-48 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
              >
                <option value="">Select PRO</option>
                {proNames.map((pro) => (
                  <option key={pro} value={pro}>
                    {pro}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-gray-700">
                {doc["PRO_new"] || doc["PRO"] || "NA"}
              </span>
            )}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100 max-w-xs">
            <div className="whitespace-pre-wrap break-words line-clamp-3">
              {doc["Notes"] || "-"}
            </div>
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {["self", "empty"].includes(activeTab) ? (
              <>
                <input
                  list={`rmp-options-${doc.id}`}
                  value={editedRMP[doc.id] ?? doc["RMP"] ?? ""}
                  onChange={(e) =>
                    setEditedRMP((prev) => ({
                      ...prev,
                      [doc.id]: e.target.value,
                    }))
                  }
                  className="w-72 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                  placeholder="Select or enter RMP..."
                />
                <datalist id={`rmp-options-${doc.id}`}>
                  {rmpNames.map((rmp, index) => (
                    <option key={index} value={rmp} />
                  ))}
                </datalist>
              </>
            ) : (
              <span className="text-gray-700">{doc["RMP"] || "-"}</span>
            )}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100 text-center">
            {doc["# billable items"]}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {doc["Billable Items"]}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {doc["Visit Description"]}
          </td>
          <td className="px-4 py-3 text-sm font-semibold text-green-700 border-r border-gray-100">
            ₹{doc["Total Price"]}
          </td>
          <td className="px-4 py-3 text-sm font-semibold text-red-600 border-r border-gray-100">
            ₹{Math.floor(doc["Total Discount Amount"] || 0)}
          </td>
          <td className="px-4 py-3 text-sm font-semibold text-blue-700 border-r border-gray-100">
            ₹{Math.floor(doc["Total Net Price"] || 0)}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {doc["INCENTIVE_GROUP"]}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            ₹{doc.discountPrice === null ? "0" : doc.discountPrice}
          </td>
          <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
            {activeTab === "self" ? (
              <input
                type="number"
                value={editedSDisPayable?.[doc.id] ?? doc.sDisPayable ?? ""}
                onChange={(e) =>
                  setEditedSDisPayable((prev) => ({
                    ...prev,
                    [doc.id]: e.target.value,
                  }))
                }
                className="w-24 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="0"
              />
            ) : (
              <>₹{Math.floor(doc.sDisPayable === null ? 0 : doc.sDisPayable)}</>
            )}
          </td>
          {["matched", "delayCashier", "delayProToDoctor"].includes(
            activeTab
          ) ? (
            <>
              <td className="px-4 py-3 border-r border-gray-100">
                <input
                  type="number"
                  value={userSDis}
                  onChange={(e) => handleInputChange(doc.id, e.target.value)}
                  className="w-24 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                  placeholder="0"
                  disabled={
                    currentUserInfo.uid === "ujucVMyuGmNotHSUhXv1g8cnufz1"
                  }
                />
              </td>
              <td className="px-4 py-3 border-r border-gray-100">
                <input
                  type="text"
                  value={remarksEditing[doc.id] ?? doc.adjustmentRemarks ?? ""}
                  onChange={(e) =>
                    setRemarksEditing((prev) => ({
                      ...prev,
                      [doc.id]: e.target.value,
                    }))
                  }
                  className="text-sm w-64 border-2 border-gray-200 rounded-lg px-3 py-2 focus:border-blue-500 focus:outline-none"
                  placeholder="Enter adjustment remarks"
                  disabled={
                    currentUserInfo.uid === "ujucVMyuGmNotHSUhXv1g8cnufz1"
                  }
                />
              </td>
              <td className="px-4 py-3 text-sm font-semibold text-purple-700 border-r border-gray-100">
                {doc.rejected ? "true" : ""}
              </td>
              <td className="px-4 py-3 text-sm font-semibold text-purple-700 border-r border-gray-100">
                ₹{Math.floor(difference)}
              </td>
              <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
                {status !== "-" && renderStatus(status)}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 border-r border-gray-100">
                {renderDate(date)}
              </td>
              {activeTab === "matched" && (
                <td className="px-4 py-3 border-r border-gray-100 relative z-50">
                  <Select
                    className="text-sm w-64"
                    classNamePrefix="react-select"
                    styles={selectStyles}
                    menuPortalTarget={document.body}
                    options={assigningDoctors.map((doctor) => ({
                      label: doctor.name,
                      value: doctor.assignId,
                    }))}
                    value={
                      // 1️⃣ First preference: local state mapping
                      selectedAssigningDoctorMapping[doc.id]
                        ? {
                            label:
                              assigningDoctors.find(
                                (d) =>
                                  d.assignId ===
                                  selectedAssigningDoctorMapping[doc.id]
                              )?.name || "",
                            value: selectedAssigningDoctorMapping[doc.id],
                          }
                        : // 2️⃣ Fallback: Firestore saved values
                        doc.assigningDoctorId
                        ? {
                            label: doc.assigningDoctorName || "",
                            value: doc.assigningDoctorId,
                          }
                        : null
                    }
                    onChange={(option) =>
                      handleAssigningDoctorChange(doc.id, option?.value || "")
                    }
                    placeholder="Select Doctor"
                    isClearable
                    menuPosition="fixed"
                  />
                  <button
                    className="ml-2 px-2 py-1 border rounded text-sm"
                    onClick={() => {
                      setLatestAssignId(calculateLatestAssignId());
                      setShowAddDoctorModal(true);
                    }}
                  >
                    + Add Doctor
                  </button>
                </td>
              )}
              <td className="sticky right-0 bg-white px-4 py-3 shadow-md z-10">
                {renderActionButton(doc, activeTab)}
              </td>
            </>
          ) : (
            <>
              <td className="px-4 py-3 border-r border-gray-100">
                {activeTab === "self" ? (
                  <input
                    type="number"
                    value={editedAdjustment?.[doc.id] ?? doc.userSDis ?? ""}
                    onChange={(e) =>
                      setEditedAdjustment((prev) => ({
                        ...prev,
                        [doc.id]: e.target.value,
                      }))
                    }
                    className="w-24 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="0"
                  />
                ) : (
                  <span className="text-gray-400">-</span>
                )}
              </td>
              <td className="px-4 py-3 border-r border-gray-100">
                {activeTab === "self" ? (
                  <input
                    type="text"
                    value={
                      editedAdjRemarks?.[doc.id] ?? doc.adjustmentRemarks ?? ""
                    }
                    onChange={(e) =>
                      setEditedAdjRemarks((prev) => ({
                        ...prev,
                        [doc.id]: e.target.value,
                      }))
                    }
                    className="text-sm w-64 border-2 border-gray-200 rounded-lg px-3 py-2 focus:border-blue-500 focus:outline-none"
                    placeholder="Enter adjustment remarks"
                  />
                ) : (
                  <span className="text-gray-400">-</span>
                )}
              </td>
              <td className="px-4 py-3 text-sm text-gray-400 border-r border-gray-100">
                -
              </td>
              <td className="px-4 py-3 text-sm text-gray-400 border-r border-gray-100">
                -
              </td>
              <td className="px-4 py-3 text-sm text-gray-700 border-r border-gray-100">
                {status !== "-" && renderStatus(status)}
              </td>
              <td className="px-4 py-3 text-sm text-gray-600 border-r border-gray-100">
                {renderDate(date)}
              </td>
              {["empty", "self"].includes(activeTab) && (
                <td className="px-4 py-3 border-r border-gray-100 relative z-50">
                  <Select
                    className="text-sm w-64"
                    classNamePrefix="react-select"
                    styles={selectStyles}
                    menuPortalTarget={document.body}
                    options={assigningDoctors.map((doctor) => ({
                      label: doctor.name,
                      value: doctor.assignId,
                    }))}
                    value={
                      !selectedAssigningDoctorMapping[doc.id] &&
                      doc.assigningDoctorId
                        ? {
                            label:
                              assigningDoctors.find(
                                (d) => d.assignId === doc.assigningDoctorId
                              )?.name || "",
                            value: doc.assigningDoctorId,
                          }
                        : selectedAssigningDoctorMapping[doc.id]
                        ? {
                            label:
                              assigningDoctors.find(
                                (d) =>
                                  d.assignId ===
                                  selectedAssigningDoctorMapping[doc.id]
                              )?.name || "",
                            value: selectedAssigningDoctorMapping[doc.id],
                          }
                        : null
                    }
                    onChange={(option) =>
                      handleAssigningDoctorChange(doc.id, option?.value || "")
                    }
                    placeholder="Select Doctor"
                    isClearable
                    menuPosition="fixed"
                  />
                  <button
                    className="ml-2 px-2 py-1 border rounded text-sm"
                    onClick={() => {
                      setLatestAssignId(calculateLatestAssignId());
                      setShowAddDoctorModal(true);
                    }}
                  >
                    + Add Doctor
                  </button>
                </td>
              )}
              <td className="sticky right-0 bg-white px-4 py-3 shadow-md z-10">
                {renderActionButton(doc, activeTab)}
              </td>
              {activeTab === "unmatched" && (
                <td className="px-4 py-3 relative z-50">
                  <div className="space-y-3">
                    <Select
                      className="text-sm"
                      classNamePrefix="react-select"
                      styles={selectStyles}
                      menuPortalTarget={document.body}
                      options={specialDiscountItems.map((item) => ({
                        label: `${item.Name} (${item.Modalities})`,
                        value: item.UniqueId,
                      }))}
                      value={
                        specialDiscountItems.find(
                          (item) => item.UniqueId === selectedMapping[doc.id]
                        )
                          ? {
                              label: `${
                                specialDiscountItems.find(
                                  (item) =>
                                    item.UniqueId === selectedMapping[doc.id]
                                ).Name
                              } (${
                                specialDiscountItems.find(
                                  (item) =>
                                    item.UniqueId === selectedMapping[doc.id]
                                ).Modalities
                              })`,
                              value: selectedMapping[doc.id],
                            }
                          : null
                      }
                      onChange={(selectedOption) =>
                        handleUnmatchedMappingChange(
                          doc.id,
                          selectedOption?.value || ""
                        )
                      }
                      placeholder="Select Match"
                      isClearable
                      menuPosition="fixed"
                    />
                    <div className="flex gap-2">
                      <button
                        className="px-4 py-2 text-sm bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-lg hover:from-gray-700 hover:to-gray-800 transform hover:scale-[1.02] transition-all duration-200 flex items-center"
                        onClick={() => openAddNewModal(doc)}
                      >
                        <svg
                          className="w-4 h-4 mr-2"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                          />
                        </svg>
                        Add New
                      </button>
                      {selectedMapping[doc.id] && (
                        <button
                          className="px-4 py-2 text-sm bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transform hover:scale-[1.02] transition-all duration-200 flex items-center"
                          onClick={() => handleApplyMapping(doc)}
                        >
                          <svg
                            className="w-4 h-4 mr-2"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                          Apply
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              )}
              {activeTab === "unmatchedDoctor" && (
                <td className="px-4 py-3 relative z-50">
                  <div className="space-y-3">
                    <Select
                      className="text-sm w-64"
                      classNamePrefix="react-select"
                      styles={selectStyles}
                      menuPortalTarget={document.body}
                      options={doctorMasterList.map((doctor) => ({
                        label: doctor["DR.NAME  "],
                        value: doctor.UniqueId,
                      }))}
                      value={
                        selectedDoctorMapping[doc.id]
                          ? {
                              label:
                                doctorMasterList.find(
                                  (d) =>
                                    d.UniqueId === selectedDoctorMapping[doc.id]
                                )?.["DR.NAME  "] || "",
                              value: selectedDoctorMapping[doc.id],
                            }
                          : null
                      }
                      onChange={(option) =>
                        handleDoctorMappingChange(doc.id, option?.value || "")
                      }
                      placeholder="Select Doctor"
                      isClearable
                      menuPosition="fixed"
                    />
                    <div className="flex gap-2">
                      <button
                        className="px-4 py-2 text-sm bg-gradient-to-r from-gray-600 to-gray-700 text-white rounded-lg hover:from-gray-700 hover:to-gray-800 transform hover:scale-[1.02] transition-all duration-200 flex items-center"
                        onClick={() => openAddNewDoctorModal(doc)}
                      >
                        <svg
                          className="w-4 h-4 mr-2"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                          />
                        </svg>
                        Add New
                      </button>
                      {selectedDoctorMapping[doc.id] && (
                        <button
                          className="px-4 py-2 text-sm bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transform hover:scale-[1.02] transition-all duration-200 flex items-center"
                          onClick={() => handleApplyDoctorMapping(doc)}
                        >
                          <svg
                            className="w-4 h-4 mr-2"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                          Apply
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              )}
            </>
          )}
        </tr>
      );
    });

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-slate-50 to-gray-50 p-6 border-b border-gray-200">
        {["unmatched", "unmatchedDoctor"].includes(activeTab) && (
          <button
            onClick={downloadUnmatchedSummary}
            className="inline-flex items-center px-6 py-3 rounded-lg bg-black text-white font-medium shadow-md hover: transform hover:scale-[1.02] transition-all duration-200"
          >
            <Download className="w-5 h-5 mr-3" />
            Download Unmatched Data
          </button>
        )}
      </div>

      {/* Table Container */}
      <div className="overflow-auto max-h-[600px] scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100">
        <table className="w-full">
          {renderHeader()}
          <tbody className="bg-white divide-y divide-gray-100">
            {filteredData.length === 0 ? renderNoData() : renderRows()}
            {visibleCount < filteredData.length && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="text-center py-8 bg-gray-50/50"
                >
                  <button
                    onClick={() => setVisibleCount((prev) => prev + 20)}
                    className="inline-flex items-center px-6 py-3 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 text-white font-medium shadow-md hover:from-indigo-700 hover:to-indigo-800 transform hover:scale-[1.02] transition-all duration-200"
                  >
                    <svg
                      className="w-5 h-5 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                    Load More ({filteredData.length - visibleCount} remaining)
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TableComponent;
