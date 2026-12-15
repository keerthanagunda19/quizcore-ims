import React from 'react';
import { X, Download, ShieldCheck, ExternalLink } from 'lucide-react';

export default function CertificateModal({ certificate, onClose }) {
  if (!certificate) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.85)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100,
      padding: '20px'
    }}>
      <div className="glass-card" style={{
        maxWidth: '850px',
        width: '100%',
        maxHeight: '90vh',
        overflowY: 'auto',
        padding: '24px',
        background: '#090d16',
        border: '1px solid rgba(56, 189, 248, 0.4)'
      }}>
        
        {/* Modal Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={20} color="#10b981" />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#f8fafc' }}>
              Digital Academic Certificate &bull; Cloud Storage Issued
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Certificate Preview Frame */}
        <div style={{
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          marginBottom: '20px',
          background: '#020617',
          display: 'flex',
          justifyContent: 'center'
        }}>
          <img
            src={certificate.downloadUrl}
            alt="Quiz Certificate"
            style={{ width: '100%', maxHeight: '520px', objectFit: 'contain' }}
          />
        </div>

        {/* Certificate Metadata */}
        <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px 18px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '20px', fontSize: '0.8rem' }}>
          <div>
            <div style={{ color: '#64748b' }}>Certificate Identifier</div>
            <div className="font-mono" style={{ color: '#38bdf8', fontWeight: 700 }}>{certificate.certificateId}</div>
          </div>
          <div>
            <div style={{ color: '#64748b' }}>Cloud Storage Token</div>
            <div className="font-mono" style={{ color: '#cbd5e1' }}>{certificate.presignedToken}</div>
          </div>
          <div>
            <div style={{ color: '#64748b' }}>Cloud Vault Provider</div>
            <div style={{ color: '#34d399', fontWeight: 600 }}>S3 / GCP Presigned Blob</div>
          </div>
        </div>

        {/* Modal Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px' }}>
          <a
            href={certificate.downloadUrl}
            download={certificate.fileName}
            className="btn btn-primary"
            style={{ textDecoration: 'none' }}
          >
            <Download size={16} /> Download SVG
          </a>
          <button onClick={onClose} className="btn btn-secondary">
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
