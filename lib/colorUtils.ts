export const getDeterministicColor = (str: string): string => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }

    // Generate Hue (0-360)
    const h = Math.abs(hash % 360);
    // Lower saturation (40%) and moderate lightness (60%) for subtle foreground
    return `hsl(${h}, 40%, 60%)`;
};

export const getDeterministicBackground = (str: string): string => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash % 360);
    // Very low saturation (20%) and high lightness (96%) for extremely subtle background
    return `hsl(${h}, 20%, 96%)`;
};

export const getDeterministicStyle = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash % 360);

    // Return CSS variables or both colors for flexibility
    return {
        color: `hsl(${h}, 60%, 40%)`, // Slightly darker for text legibility
        backgroundColor: `hsl(${h}, 60%, 96%)`, // Very light pastel
        borderColor: `hsl(${h}, 60%, 85%)`
    };
};
