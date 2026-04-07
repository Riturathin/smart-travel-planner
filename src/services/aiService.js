export const getTravelAdvice = async (distance, duration, weather) => {
    const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

    // Updated to the model found in your CURL list
    const URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

    try {
        const response = await fetch(URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: `I'm driving ${distance} miles in ${weather.temp}°F weather (${weather.description}). Give me 3 quick travel tips.`
                    }]
                }]
            })
        });

        const data = await response.json();

        if (data.error) {
            console.error("Gemini Error:", data.error.message);
            return "AI is updating its maps. Drive safe!";
        }

        return data.candidates[0].content.parts[0].text;
    } catch (error) {
        console.error("Network Error:", error);
        return "Check your tire pressure and enjoy the trip!";
    }
};


export const getHaltDetails = async (cityName, weather) => {
    const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
    const URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

    const prompt = `Provide a travel guide for the city: ${cityName}. 
    Current weather context: ${weather.temp}°F.
    Please provide:
    1. Top 2 Tourist Places.
    2. Recommended Restaurants & Local Markets.
    3. Availability of Petrol Pumps/Charging Stations.
    4. Average cost of a 1-night stay (Budget vs Luxury).
    5. A 4-hour "Quick Visit" itinerary.
    Keep it concise and formal.`;

    try {
        const response = await fetch(URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        const data = await response.json();
        return data.candidates[0].content.parts[0].text;
    } catch (error) {
        return "Local guide is currently unavailable.";
    }
};