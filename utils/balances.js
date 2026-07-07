export const calculateRawBalances = (group) => {
  const balances = {};
  if (!group) return balances;

  group?.members?.forEach((m) => (balances[m.name] = 0));

  (group.expenses || []).forEach((exp) => {
    const { amount, paidBy, split } = exp;

    Object.entries(split).forEach(([member, percent]) => {
      if (member !== paidBy) {
        const owedAmount = (amount * percent) / 100;
        balances[member] -= owedAmount;
        balances[paidBy] += owedAmount;
      }
    });
  });

  if (group.settlements && group.settlements.length > 0) {
    group.settlements.forEach((s) => {
      balances[s.from] += parseFloat(s.amount);
      balances[s.to] -= parseFloat(s.amount);
    });
  }

  return balances;
};

export const calculateNetBalances = (group) => {
  if (!group || !group.expenses) return [];

  const balances = calculateRawBalances(group);

  const creditors = [];
  const debtors = [];

  Object.entries(balances).forEach(([member, amt]) => {
    if (amt > 0) creditors.push({ member, amt });
    else if (amt < 0) debtors.push({ member, amt: -amt });
  });

  const result = [];

  debtors.forEach((debtor) => {
    let remaining = debtor.amt;

    for (let i = 0; i < creditors.length; i++) {
      const creditor = creditors[i];
      if (creditor.amt === 0) continue;

      const pay = Math.min(remaining, creditor.amt);
      result.push(
        `${debtor.member} owes ${creditor.member} ₹${pay.toFixed(2)}`
      );
      creditor.amt -= pay;
      remaining -= pay;

      if (remaining <= 0) break;
    }
  });

  return result; // array of simplified strings
};
