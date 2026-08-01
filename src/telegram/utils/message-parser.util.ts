export interface ParsedTransaction {
  amount: number;
  description: string;
  type: 'expense' | 'income';
}

export function parseTransactionMessage(text: string): ParsedTransaction | null {
  // Remove extra whitespace
  const cleanText = text.trim().replace(/\s+/g, ' ');

  // Patterns for income detection
  const incomePatterns = [
    /masuk/i,
    /gaji/i,
    /pendapatan/i,
    /terima/i,
    /income/i,
    /dapat/i,
  ];

  // Check if it's income
  const isIncome = incomePatterns.some(pattern => pattern.test(cleanText));

  // Pattern 1: 12k or 12000
  const pattern1 = /^(\d+(?:[.,]\d+)?)(k|jt|rb|ribu|juta)?(?:\s+(.+))?$/i;
  const match1 = cleanText.match(pattern1);

  if (match1) {
    let amount = parseFloat(match1[1].replace(',', '.'));
    const unit = match1[2]?.toLowerCase();
    const description = match1[3]?.trim() || '';

    // Convert based on unit
    if (unit === 'k' || unit === 'rb' || unit === 'ribu') {
      amount *= 1000;
    } else if (unit === 'jt' || unit === 'juta') {
      amount *= 1000000;
    }

    if (description) {
      return {
        amount: Math.round(amount),
        description,
        type: isIncome ? 'income' : 'expense',
      };
    }
  }

  // Pattern 2: beli mie 12k or gajian 5jt
  const pattern2 = /^(.+?)\s+(\d+(?:[.,]\d+)?)(k|jt|rb|ribu|juta)?$/i;
  const match2 = cleanText.match(pattern2);

  if (match2) {
    const description = match2[1].trim();
    let amount = parseFloat(match2[2].replace(',', '.'));
    const unit = match2[3]?.toLowerCase();

    // Convert based on unit
    if (unit === 'k' || unit === 'rb' || unit === 'ribu') {
      amount *= 1000;
    } else if (unit === 'jt' || unit === 'juta') {
      amount *= 1000000;
    }

    return {
      amount: Math.round(amount),
      description,
      type: isIncome ? 'income' : 'expense',
    };
  }

  return null;
}

// Category detection for expenses
export function detectExpenseCategory(description: string): string {
  const lowerDesc = description.toLowerCase();

  const categories: Record<string, string[]> = {
    Food: [
      'makan',
      'jajan',
      'mie',
      'nasi',
      'batagor',
      'soto',
      'bakso',
      'kopi',
      'teh',
      'beli makan',
      'sarapan',
      'makan siang',
      'makan malam',
      'snack',
      'minuman',
      'restoran',
      'warung',
      'somay',
    ],
    Transportation: [
      'transportasi',
      'bensin',
      'taksi',
      'ojek',
      'grab',
      'gojek',
      'bis',
      'bus',
      'kereta',
      'motor',
      'mobil',
      'parkir',
      'tol',
    ],
    Utilities: [
      'listrik',
      'air',
      'wifi',
      'internet',
      'telephone',
      'pulsa',
      'telepon',
      'token',
      'pdam',
      'pln',
      'kuota',
      'paket data',
    ],
    Shopping: [
      'belanja',
      'beli',
      'shopping',
      'pakaian',
      'sepatu',
      'tas',
      'baju',
      'celana',
      'toko',
    ],
    Entertainment: [
      'hiburan',
      'bioskop',
      'nonton',
      'gaming',
      'game',
      'musik',
      'konser',
      'tiket',
      'netflix',
      'spotify',
    ],
    Health: [
      'kesehatan',
      'obat',
      'rumah sakit',
      'dokter',
      'apotek',
      'vaksin',
      'rs',
      'klinik',
      'vitamin',
    ],
  };

  for (const [category, keywords] of Object.entries(categories)) {
    if (keywords.some((keyword) => lowerDesc.includes(keyword))) {
      return category;
    }
  }

  return 'Other';
}

// Category detection for income
export function detectIncomeCategory(description: string): string {
  const lowerDesc = description.toLowerCase();

  const categories: Record<string, string[]> = {
    Salary: ['gaji', 'salary', 'upah', 'thr', 'bonus'],
    Business: ['bisnis', 'usaha', 'dagang', 'jual', 'penjualan', 'omset'],
    Freelance: ['freelance', 'projek', 'project', 'klien', 'client'],
    Investment: ['investasi', 'dividen', 'saham', 'reksadana', 'crypto'],
    Gift: ['hadiah', 'gift', 'bonus', 'thr', 'angpao'],
    Other: ['lain', 'other', 'lainnya'],
  };

  for (const [category, keywords] of Object.entries(categories)) {
    if (keywords.some((keyword) => lowerDesc.includes(keyword))) {
      return category;
    }
  }

  return 'Other Income';
}