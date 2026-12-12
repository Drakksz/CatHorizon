/** Provider errors may contain upstream request headers or credential values. */
export function providerRequestFailure(response, result, operation) {
  if (operation === `save` && result?.error?.code === `credential_sync_failed`) {
    return `A configuração local foi salva, mas a credencial não foi atualizada. Salve novamente para tentar concluir.`;
  }
  const status = Number.isInteger(response?.status) && response.status >= 100 && response.status <= 599
    ? ` (HTTP ${response.status})` : ``;
  return operation === `probe`
    ? `Não foi possível testar a conexão${status}. Confira a URL, a chave e o protocolo.`
    : `Não foi possível concluir o salvamento${status}. Confira os dados e a conexão local antes de tentar novamente.`;
}

/** Blank fields preserve credentials; only newly entered values request replacement. */
export function providerCredentialFields(keys) {
  if (!keys.length) return {};
  if (keys.some(key => /\{(?:env|file):/i.test(key))) {
    if (keys.length !== 1) throw new Error(`invalid_key_pool`);
    return { apiKey: keys[0] };
  }
  return { apiKey: keys[0], apiKeys: keys };
}
