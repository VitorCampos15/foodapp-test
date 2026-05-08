export interface ViaCepSuccess {
  cep: string
  logradouro: string
  complemento: string
  bairro: string
  localidade: string
  uf: string
}

type ViaCepJson = ViaCepSuccess & { erro?: boolean }

export function onlyCepDigits(input: string): string {
  return input.replace(/\D/g, '').slice(0, 8)
}

export function formatCepDisplay(digits: string): string {
  const d = onlyCepDigits(digits)
  if (d.length <= 5) return d
  return `${d.slice(0, 5)}-${d.slice(5)}`
}

export async function fetchViaCep(
  cep8: string
): Promise<{ ok: true; data: ViaCepSuccess } | { ok: false; message: string }> {
  if (cep8.length !== 8) {
    return { ok: false, message: 'Informe um CEP com 8 dígitos.' }
  }

  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep8}/json/`)
    if (!res.ok) {
      return {
        ok: false,
        message: 'Não foi possível consultar o CEP. Tente novamente.',
      }
    }

    const json = (await res.json()) as ViaCepJson

    if (json.erro === true) {
      return { ok: false, message: 'CEP não encontrado.' }
    }

    return {
      ok: true,
      data: {
        cep: json.cep,
        logradouro: json.logradouro,
        complemento: json.complemento,
        bairro: json.bairro,
        localidade: json.localidade,
        uf: json.uf,
      },
    }
  } catch {
    return { ok: false, message: 'Erro de rede ao consultar o CEP.' }
  }
}

export function buildAddressFromViaCep(
  data: ViaCepSuccess,
  numberAndComplement: string
): string {
  const num = numberAndComplement.trim()
  const street = [data.logradouro, num].filter(Boolean).join(', ')
  return `${street} — ${data.bairro}, ${data.localidade}/${data.uf} — CEP ${data.cep}`
}
