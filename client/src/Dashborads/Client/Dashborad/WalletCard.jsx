import { RefreshCcw } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const WalletCard = ({
  title,
  value,
  icon: Icon,
  bgFrom,
  bgTo,
  subtitle,
  onRefresh,
  loading = false,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className={`roi-wallet-card relative ${onRefresh ? "roi-wallet-featured" : ""}`}
      data-tone={bgFrom}
      data-tone-end={bgTo}
    >

      {/* Refresh button */}
      {onRefresh && (
        <button
          onClick={onRefresh}
          className="roi-wallet-refresh"
          title="Refresh"
          disabled={loading}
        >
          <RefreshCcw size={20} className={loading ? "animate-spin" : ""} />
        </button>
      )}

      {/* Header */}
      <div className="roi-wallet-head flex justify-between items-center">
        <h3 className="roi-wallet-title">{title}</h3>
        {Icon && (
          <div className="roi-wallet-icon">
            <Link to="/user/wallets" aria-label={`Open wallets: ${title}`}><Icon size={22} /></Link>
          </div>
        )}
      </div>

      {/* Value */}
      <p className="roi-wallet-amount">
        ${typeof value === "number" ? value.toFixed(2) : value || "0.00"}
      </p>

      {/* Subtitle */}
      {subtitle && (
        <p className="roi-wallet-subtitle">{subtitle}</p>
      )}
    </motion.div>
  );
};

export default WalletCard;
