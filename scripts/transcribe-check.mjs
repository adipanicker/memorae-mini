
import { GoogleGenAI } from '@google/genai';

const [file, mime] = process.argv.slice(2);

const ai = new GoogleGenAI({
    apiKey: process.env.EXPO_PUBLIC_GEMINI_KEY,
    httpOptions: {
        apiVersion: 'v1beta',
    },
});

try {
    console.log('Uploading audio...');

    const audioFile = await ai.files.upload({
        file,
        config: {
            mimeType: mime,
        },
    });

    console.log('Audio uploaded. Transcribing...');

    const response = await ai.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
            {
                type: 'audio',
                uri: audioFile.uri,
                mime_type: audioFile.mimeType,
            },
        ],
        generation_config: {
            transcription_config: {
                language_codes: [],
                mode: 'smart',
            },
        },
    });

    console.log('\n========== TRANSCRIPTION ==========\n');
    console.log(response.output_text);
    console.log('\n===================================');

} catch (error) {
    console.error('Transcription failed:', error);
}
