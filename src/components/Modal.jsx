import React from "react";

export default function Modal({ open, title, message, onClose }) {
  if (!open) return null;
  
  return (
    <div 
      className="modalBackdrop"
      onClick={onClose}
    >
      <div 
        className="modalCard"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modalTitle">
          {title || "Alert"}
        </div>
        
        <div className="modalMsg">
          {message}
        </div>
        
        <div className="modalActions">
          <button 
            className="btn primary"
            onClick={onClose}
            style={{ minWidth: '140px', fontSize: '16px' }}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}