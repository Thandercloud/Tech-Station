export const formatCurrency = (amount) => {
  if (amount === undefined || amount === null || isNaN(amount)) {
    return '৳0';
  }
  const num = Math.round(Number(amount));
  return `৳${num.toLocaleString('en-US')}`;
};
