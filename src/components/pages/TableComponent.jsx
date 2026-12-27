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
      minHeight: "34px",
      fontSize: "12px",
      border: "1px solid #cbd5e1",
      borderRadius: "8px",
      backgroundColor: "#ffffff",
      boxShadow: state.isFocused ? "0 0 0 3px rgba(79, 70, 229, 0.14)" : "none",
      borderColor: state.isFocused ? "#4f46e5" : "#cbd5e1",
      "&:hover": { borderColor: "#4f46e5" },
    }),
    option: (base, state) => ({
      ...base,
      fontSize: "12px",
      padding: "8px 12px",
      backgroundColor: state.isSelected
        ? "#4f46e5"
        : state.isFocused
        ? "#eef2ff"
        : "white",
      color: state.isSelected ? "white" : "#1e293b",
    }),
    menu: (base) => ({
      ...base,
      zIndex: 9999,
      borderRadius: "10px",
      border: "1px solid #e2e8f0",
      boxShadow:
        "0 20px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08)",
    }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  };

  // Render table header
  const renderHeader = () => (
    <thead className="bg-slate-900 sticky top-0 z-30">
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
              className={`px-3.5 py-3 text-left font-semibold text-[11px] uppercase tracking-wider border-r border-slate-800 last:border-r-0 whitespace-nowrap transition-colors ${
                hasActiveFilter
                  ? "bg-indigo-600 text-white"
                  : "text-slate-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="whitespace-nowrap">{col.label}</span>
                {!isActionColumn && (
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      onClick={() => handleSort(col.key)}
                      className="text-slate-400 hover:text-white transition"
                      title={`Sort by ${col.label}`}
                    >
                      {getSortIcon(col.key)}
                    </button>
                    <Filter
                      className={`w-3.5 h-3.5 cursor-pointer transition ${
                        hasActiveFilter
                          ? "text-white"
                          : "text-slate-400 hover:text-white"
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
                ? "bg-green-600 hover:bg-green-700 text-white"
                : isFlagged
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "bg-blue-600 hover:bg-blue-700 text-white"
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
    hover:bg-blue-50/70 transition-all duration-200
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
          <td className="px-3.5 py-2.5 text-xs font-semibold text-emerald-700 border-r border-slate-100 whitespace-nowrap tabular-nums text-right">
            ₹{Math.round(Number(doc["Total Price"] || 0)).toLocaleString("en-IN")}
          </td>
          <td className="px-3.5 py-2.5 text-xs font-semibold text-rose-600 border-r border-slate-100 whitespace-nowrap tabular-nums text-right">
            ₹{Math.floor(Number(doc["Total Discount Amount"] || 0)).toLocaleString("en-IN")}
          </td>
          <td className="px-3.5 py-2.5 text-xs font-semibold text-indigo-700 border-r border-slate-100 whitespace-nowrap tabular-nums text-right">
            ₹{Math.floor(Number(doc["Total Net Price"] || 0)).toLocaleString("en-IN")}
          </td>
          <td className="px-3.5 py-2.5 text-xs text-slate-700 border-r border-slate-100 whitespace-nowrap text-center font-medium">
            {doc["INCENTIVE_GROUP"] || "-"}
          </td>
          <td className="px-3.5 py-2.5 text-xs text-slate-700 border-r border-slate-100 whitespace-nowrap tabular-nums text-right">
            ₹{Number(doc.discountPrice || 0).toLocaleString("en-IN")}
          </td>
          <td className="px-3.5 py-2.5 text-xs text-slate-800 font-semibold border-r border-slate-100 whitespace-nowrap tabular-nums text-right">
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
                className="brand-input w-24 py-1 text-xs text-right"
                placeholder="0"
              />
            ) : (
              <>₹{Math.floor(Number(doc.sDisPayable || 0)).toLocaleString("en-IN")}</>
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
                <td className="px-3.5 py-2.5 border-r border-slate-100">
                  <div className="flex items-center gap-2 min-w-[270px]">
                    <div className="flex-1 min-w-[175px]">
                      <Select
                        className="text-xs"
                        classNamePrefix="react-select"
                        styles={selectStyles}
                        menuPortalTarget={document.body}
                        options={assigningDoctors.map((doctor) => ({
                          label: doctor.name,
                          value: doctor.assignId,
                        }))}
                        value={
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
                            : doc.assigningDoctorId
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
                    </div>
                    <button
                      type="button"
                      className="brand-btn-secondary px-2.5 py-1.5 text-[11px] whitespace-nowrap flex-shrink-0"
                      onClick={() => {
                        setLatestAssignId(calculateLatestAssignId());
                        setShowAddDoctorModal(true);
                      }}
                    >
                      + Add
                    </button>
                  </div>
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
                        className="px-4 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-all duration-200 flex items-center"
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
                          className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all duration-200 flex items-center"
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
                        label: doctor["DR.NAME"],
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
                        className="px-4 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-all duration-200 flex items-center"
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
                          className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all duration-200 flex items-center"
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
    <div className="brand-card overflow-hidden">
      {/* Compact Header Bar */}
      <div className="bg-slate-50/80 px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-medium text-slate-500">
          Showing{" "}
          <span className="font-bold text-slate-800">
            {Math.min(visibleCount, filteredData.length)}
          </span>{" "}
          of{" "}
          <span className="font-bold text-slate-800">{filteredData.length}</span>{" "}
          records
        </div>
        {["unmatched", "unmatchedDoctor"].includes(activeTab) && (
          <button
            onClick={downloadUnmatchedSummary}
            className="brand-btn-primary inline-flex items-center gap-2 px-4 py-1.5 text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            Download Unmatched Data
          </button>
        )}
      </div>

      {/* Table Container */}
      <div className="overflow-auto max-h-[620px]">
        <table className="w-full">
          {renderHeader()}
          <tbody className="bg-white divide-y divide-slate-100">
            {filteredData.length === 0 ? renderNoData() : renderRows()}
            {visibleCount < filteredData.length && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="text-center py-6 bg-slate-50/60"
                >
                  <button
                    onClick={() => setVisibleCount((prev) => prev + 20)}
                    className="brand-btn-secondary inline-flex items-center gap-2 px-5 py-2 text-xs"
                  >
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
