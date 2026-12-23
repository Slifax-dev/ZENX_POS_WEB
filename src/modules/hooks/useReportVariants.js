import { useEffect, useRef, useState } from 'react';
import ApiServices from '../../api/apiServices'
import { reportSelection } from '../utils/reportRequests';

// The lookup is scoped to an exact item code. Stale requests cannot replace a new selection.
export default function useReportVariants(helper, itemCode, selected) {
  const [result, setResult] = useState({ code: '', variants: [] });
  const generation = useRef(0);
  const code = itemCode.trim();
  useEffect(() => {
    const request = ++generation.current;
    if (!code) return undefined;
    const timer = setTimeout(async () => {
      try {
        const response = await helper.postMethod(ApiServices.zenxposGetReportVariants, { itemCode: code });
        if (request === generation.current) setResult({ code, variants: response?.data?.variants || [] });
      } catch { if (request === generation.current) setResult({ code, variants: [] }); }
    }, 250);
    return () => { clearTimeout(timer); generation.current += 1; };
  }, [helper, code]);
  const variants = result.code === code ? result.variants : [];
  const options = variants.map(option => ({ ...option, label: `${option.code} - ${option.label}` }));
  return { options, ...reportSelection(variants, selected), loading: !!code && result.code !== code };
}
