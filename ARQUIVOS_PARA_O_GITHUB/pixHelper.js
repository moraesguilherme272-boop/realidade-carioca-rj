// pixHelper.js - Utilitário para geração de códigos Pix BR Code (Padrão Banco Central / EMVCo)
const QRCode = require('qrcode');

function crc16(buffer) {
  let crc = 0xFFFF;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
      } else {
        crc = (crc << 1) & 0xFFFF;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function formatTLV(id, value) {
  const strVal = String(value);
  const len = String(strVal.length).padStart(2, '0');
  return `${id}${len}${strVal}`;
}

/**
 * Gera a string Pix Copia e Cola (EMVCo)
 */
function generatePixCode({ key, name, city, amount, txid }) {
  const cleanKey = String(key || '').trim();
  const cleanName = (name || 'REALIDADE CARIOCA RJ').substring(0, 25).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const cleanCity = (city || 'RIO DE JANEIRO').substring(0, 15).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const cleanTxid = (txid || '***').substring(0, 25).replace(/[^a-zA-Z0-9]/g, '');
  const formattedAmount = Number(amount).toFixed(2);

  // Merchant Account Information (Tag 26)
  const maiGui = formatTLV('00', 'br.gov.bcb.pix');
  const maiKey = formatTLV('01', cleanKey);
  const mai = formatTLV('26', maiGui + maiKey);

  // Additional Data Field Template (Tag 62)
  const txidTLV = formatTLV('05', cleanTxid || '***');
  const addData = formatTLV('62', txidTLV);

  let raw = 
    formatTLV('00', '01') +             // Payload Format Indicator
    mai +                               // Merchant Account Info
    formatTLV('52', '0000') +           // Merchant Category Code
    formatTLV('53', '986') +            // Currency (BRL)
    formatTLV('54', formattedAmount) +  // Transaction Amount
    formatTLV('58', 'BR') +             // Country Code
    formatTLV('59', cleanName) +        // Merchant Name
    formatTLV('60', cleanCity) +        // Merchant City
    addData +                           // Additional Data
    '6304';                             // CRC16 placeholder

  const crc = crc16(raw);
  return raw + crc;
}

/**
 * Gera o QR Code em Data URL (imagem base64 PNG)
 */
async function generatePixQRCode(pixCode) {
  try {
    return await QRCode.toDataURL(pixCode, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: {
        dark: '#000000',
        light: '#ffffff'
      }
    });
  } catch (err) {
    console.error('Erro ao gerar QR Code:', err);
    return null;
  }
}

module.exports = {
  generatePixCode,
  generatePixQRCode
};
