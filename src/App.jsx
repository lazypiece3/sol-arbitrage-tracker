// src/App.jsx
import React, { useState, useEffect } from 'react';
import {
  useWallet,
  useConnection,
  WalletMultiButton,
} from '@solana/wallet-adapter-react';
import { WalletDisconnectButton } from '@solana/wallet-adapter-react-ui';

// Fungsi untuk ambil harga token dari Jupiter
async function fetchTokenPrice(tokenId) {
  try {
    const res = await fetch(`https://price.jup.ag/v6/price?ids=${tokenId}`);
    const data = await res.json();
    return data.data[tokenId]?.price || null;
  } catch (err) {
    console.error(`Gagal ambil harga ${tokenId}:`, err);
    return null;
  }
}

// Fungsi deteksi arbitrase sederhana
function detectArbitrage(price1, price2, symbol1, symbol2, threshold = 0.5) {
  if (!price1 || !price2) return null;

  const avg = (price1 + price2) / 2;
  const diffPercent = Math.abs(price1 - price2) / avg * 100;

  if (diffPercent > threshold) {
    return {
      token1: symbol1,
      token2: symbol2,
      price1,
      price2,
      diffPercent: diffPercent.toFixed(2),
    };
  }
  return null;
}

export default function App() {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const [prices, setPrices] = useState({});
  const [arbitrageOpportunity, setArbitrageOpportunity] = useState(null);
  const [loading, setLoading] = useState(false);

  const tokensToTrack = [
    { id: 'SOL', name: 'Wrapped SOL' },
    { id: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyB7u6', name: 'USDC' },
    { id: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', name: 'USDT' },
  ];

  const fetchAllPrices = async () => {
    setLoading(true);
    const priceMap = {};
    for (const token of tokensToTrack) {
      const price = await fetchTokenPrice(token.id);
      priceMap[token.id] = price;
    }
    setPrices(priceMap);

    // Contoh: bandingkan USDC vs USDT (seharusnya ~1:1)
    const usdcPrice = priceMap['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyB7u6'];
    const usdtPrice = priceMap['Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'];
    
    const opportunity = detectArbitrage(usdcPrice, usdtPrice, 'USDC', 'USDT');
    setArbitrageOpportunity(opportunity);

    setLoading(false);
  };

  useEffect(() => {
    fetchAllPrices();
    const interval = setInterval(fetchAllPrices, 15000); // Update tiap 15 detik
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>🔍 Solana Arbitrage Tracker</h1>

      <div style={{ marginBottom: '1rem' }}>
        {connected ? (
          <div>
            <span>Connected: {publicKey?.toBase58().slice(0, 6)}...{publicKey?.toBase58().slice(-4)}</span>
            <WalletDisconnectButton style={{ marginLeft: '1rem' }} />
          </div>
        ) : (
          <WalletMultiButton />
        )}
      </div>

      {loading && <p>🔄 Loading prices...</p>}

      <div style={{ marginTop: '1rem' }}>
        <h2>Harga Token</h2>
        <ul>
          {tokensToTrack.map((token) => (
            <li key={token.id}>
              <strong>{token.name}</strong>: {prices[token.id] ? `$${prices[token.id].toFixed(4)}` : '—'}
            </li>
          ))}
        </ul>
      </div>

      {arbitrageOpportunity && (
        <div style={{ marginTop: '2rem', padding: '1rem', backgroundColor: '#e6ffed', border: '1px solid #2e8540', borderRadius: '8px' }}>
          <h3>🚨 Peluang Arbitrase Terdeteksi!</h3>
          <p>
            {arbitrageOpportunity.token1} = ${arbitrageOpportunity.price1?.toFixed(6)}<br />
            {arbitrageOpportunity.token2} = ${arbitrageOpportunity.price2?.toFixed(6)}<br />
            <strong>Selisih: {arbitrageOpportunity.diffPercent}%</strong>
          </p>
          <p>⚠️ Ingat: Biaya transaksi & slippage bisa menghilangkan keuntungan!</p>
        </div>
      )}

      {!arbitrageOpportunity && !loading && (
        <p style={{ color: 'green', marginTop: '1rem' }}>✅ Tidak ada peluang arbitrase signifikan saat ini.</p>
      )}
    </div>
  );
}
