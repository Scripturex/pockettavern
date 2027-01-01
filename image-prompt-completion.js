// Check metadata before extracting text: a fluent prefix can still be only
// the first few tags when a reasoning model exhausts its output budget.
export function requireCompleteImagePrompt(response) {
    const reason = response?.choices?.[0]?.finish_reason ?? response?.candidates?.[0]?.finishReason
        ?? response?.stop_reason ?? response?.finish_reason ?? '';
    if (/^(length|max_tokens|max_output_tokens|model_length)$/i.test(String(reason))) {
        const error = new Error('The image description was cut off by the token limit. Increase the generation response limit; the incomplete prompt was not sent for drawing.');
        error.name = 'ImagePromptIncomplete';
        throw error;
    }
}
