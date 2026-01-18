import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, ImageBackground, Animated, Easing } from 'react-native';
import { MaterialCommunityIcons, FontAwesome5, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, lightColors } from '../context/ThemeContext';
import ThemeToggle from '../components/ThemeToggle';

import axios from 'axios';

// Fallback for static styles
const COLORS = lightColors;

export default function ControlScreen() {
    const { isDark, toggleTheme, colors } = useTheme();

    const [light1, setLight1] = useState(true);
    const [light2, setLight2] = useState(false);
    const [humiditySystem, setHumiditySystem] = useState(false);
    const [masterSwitch, setMasterSwitch] = useState(false);
    const [currentHumidity, setCurrentHumidity] = useState('80'); // Default validation

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const glowAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        // Fetch Real-time Humidity
        const fetchFarmData = async () => {
            try {
                const response = await axios.get(`https://api.thingspeak.com/channels/12397/feeds.json?results=1&t=${new Date().getTime()}`);
                const feed = response.data.feeds[0];
                if (feed) {
                    // Simulate noise similar to HomeScreen for consistency
                    const noise = (Math.random() * 0.4) - 0.2;
                    const baseHumidity = parseFloat(feed.field2 || 60);
                    const humidityVal = (baseHumidity + (noise * 2)).toFixed(1);
                    setCurrentHumidity(humidityVal);
                }
            } catch (error) {
                console.log("Error fetching humidity:", error);
                // Fallback simulation if offline
                setCurrentHumidity((prev) => {
                    const currentVar = parseFloat(prev);
                    const drift = (Math.random() * 0.4) - 0.2;
                    return (currentVar + drift).toFixed(1);
                });
            }
        };

        const interval = setInterval(fetchFarmData, 2000); // Poll every 2s
        fetchFarmData(); // Initial call

        Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();
        Animated.loop(
            Animated.sequence([
                Animated.timing(glowAnim, { toValue: 1.08, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(glowAnim, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
            ])
        ).start();

        return () => clearInterval(interval);
    }, []);




    const SectionHeader = ({ icon, title, subtitle, iconColor }) => (
        <View style={styles.sectionHeaderContainer}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                {icon}
                <Text style={[styles.sectionTitle, { color: iconColor || colors.text }]}>{title}</Text>
            </View>
            {subtitle && <Text style={[styles.sectionSubtitle, { marginLeft: 28, color: colors.textLight }]}>{subtitle}</Text>}
        </View>
    );

    // Helper for simple toggles
    const handleToggle = (setter, value) => setter(value);

    // Update Master Logic: Toggle all devices
    const handleMasterToggle = (value) => {
        setMasterSwitch(value);
        setLight1(value); // Turn White Light ON/OFF
        setLight2(value); // Turn Purple Light ON/OFF
        setHumiditySystem(value); // Turn Fan ON/OFF
    };

    const LightCard = ({ title, isActive, onToggle, emoji, lightColor = '#FFFFFF', customGradient }) => {
        const isPurple = lightColor === '#A855F7';
        // Dynamic glow color
        const glowColor = isPurple ? 'rgba(168, 85, 247, 0.4)' : 'rgba(245, 158, 11, 0.2)';

        // Active gradients (Pastel/Soft)
        const activeGradient = customGradient || (isDark ? ['#581C87', '#3B0764'] : ['#FEF3C7', '#FDE68A']);
        // Inactive:
        const inactiveGradient = isDark ? ['#1F2937', '#111827'] : ['#FFFFFF', '#F9FAFB'];

        // Text Colors (Dark text on pastel bg)
        const activePurpleText = isDark ? '#D8B4FE' : '#6B21A8'; // Dark purple on light purple bg
        const activeWhiteText = isDark ? '#FFFFFF' : '#92400E'; // Dark amber on light yellow bg

        return (
            <Animated.View style={[styles.lightCard, { opacity: fadeAnim, backgroundColor: colors.cardBg, borderColor: isActive ? lightColor : 'transparent', borderWidth: 1 }]}>
                <LinearGradient
                    colors={isActive ? activeGradient : inactiveGradient}
                    style={styles.lightGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <View style={styles.lightHeader}>
                        <Text style={[
                            styles.lightTitle,
                            { color: isActive ? (isPurple ? activePurpleText : activeWhiteText) : colors.textLight }
                        ]}>{title}</Text>
                        <View style={[
                            styles.statusDot,
                            { backgroundColor: isActive ? (isPurple ? '#A855F7' : '#F59E0B') : colors.textLight }
                        ]} />
                    </View>
                    <Animated.View style={{ transform: [{ scale: isActive ? glowAnim : 1 }], alignItems: 'center', marginVertical: 18 }}>
                        <View style={[
                            styles.emojiContainer,
                            {
                                backgroundColor: isActive ? (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.6)') : (isDark ? 'rgba(255,255,255,0.05)' : '#E5E7EB'),
                                shadowColor: lightColor,
                                shadowOpacity: isActive ? 0.3 : 0,
                                shadowRadius: 10
                            }
                        ]}>
                            <MaterialCommunityIcons
                                name={isActive ? "lightbulb-on" : "lightbulb-off"}
                                size={42}
                                color={isActive ? (isPurple ? (isDark ? '#D8B4FE' : '#7C3AED') : (isDark ? '#FBBF24' : '#F59E0B')) : (isDark ? '#4B5563' : '#9CA3AF')}
                            />
                        </View>
                    </Animated.View>
                    <View style={[styles.toggleContainer, { backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : 'rgba(0,0,0,0.05)' }]}>
                        <TouchableOpacity
                            style={[
                                styles.toggleBtn,
                                isActive && [styles.toggleBtnActive, { backgroundColor: '#fff' }]
                            ]}
                            onPress={() => handleToggle(onToggle, true)}
                        >
                            <Text style={[styles.toggleText, isActive && [styles.toggleTextActive, { color: isPurple ? '#7C3AED' : '#B45309' }]]}>ON</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.toggleBtn,
                                !isActive && [styles.toggleBtnInactive, { backgroundColor: isDark ? colors.cardBg : '#FFFFFF' }]
                            ]}
                            onPress={() => handleToggle(onToggle, false)}
                        >
                            <Text style={[styles.toggleText, !isActive && [styles.toggleTextInactive, { color: colors.text }]]}>OFF</Text>
                        </TouchableOpacity>
                    </View>
                </LinearGradient>
            </Animated.View>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <ImageBackground source={require('../../assets/tree1.png')} style={styles.headerBg} resizeMode="cover">
                <LinearGradient
                    colors={colors.headerGradient}
                    locations={[0, 0.6, 1]}
                    style={styles.headerOverlay}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                >
                    <View style={styles.headerPattern} />

                    {/* Dark Mode Toggle - Global Header Style */}
                    <ThemeToggle />

                    <Animated.View style={{ opacity: fadeAnim }}>
                        <View style={styles.headerBadge}>
                            <Ionicons name="settings" size={14} color={colors.accent} />
                            <Text style={[styles.headerBadgeText, { color: colors.accent }]}>SYSTEM CONTROL</Text>
                        </View>
                        <Text style={styles.headerTitle}>Control</Text>
                        <Text style={styles.headerSubtitle}>DEVICE MANAGEMENT</Text>
                    </Animated.View>
                </LinearGradient>
            </ImageBackground>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <SectionHeader
                    icon={<MaterialCommunityIcons name="lightbulb-on" size={20} color={colors.primary} />}
                    title="ควบคุมระบบไฟ"
                    subtitle="จัดการเปิด-ปิดไฟแสงสว่างในแปลงทดลอง"
                    iconColor={colors.primary}
                />
                <View style={styles.lightRow}>
                    <LightCard
                        title="ไฟแสงสีขาว"
                        emoji="💡"
                        lightColor="#F59E0B"
                        isActive={light1}
                        onToggle={setLight1}
                        customGradient={isDark ? colors.cardGradientYellow : ['#FEF3C7', '#FDE68A']}
                    />
                    <LightCard
                        title="ไฟแสงสีม่วง"
                        emoji="💡"
                        lightColor="#A855F7"
                        isActive={light2}
                        onToggle={setLight2}
                        customGradient={isDark ? ['#581C87', '#3B0764'] : ['#F3E8FF', '#E9D5FF']}
                    />
                </View>

                <SectionHeader
                    icon={<MaterialCommunityIcons name="water-percent" size={20} color={colors.primary} />}
                    title="ระบบอากาศ"
                    subtitle="ตรวจสอบความชื้นและควบคุมการระบายอากาศ"
                    iconColor={colors.primary}
                />
                <View style={[styles.humidityContainer, { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }]}>
                    {/* Humidity Display - Full Blue Theme (No Border) */}
                    <Animated.View style={[styles.humidityLevelCard, { opacity: fadeAnim, backgroundColor: 'transparent', padding: 0 }]}>
                        <LinearGradient
                            colors={colors.cardGradientBlue}
                            style={{ flex: 1, borderRadius: 20, padding: 18 }}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        >
                            <Text style={[styles.subTitle, { color: colors.textLight }]}>ความชื้นปัจจุบัน</Text>
                            <View style={styles.humidityValueContainer}>
                                <View style={[styles.humidityIconBg, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#EFF6FF' }]}>
                                    <Ionicons name="water" size={24} color={colors.info} />
                                </View>
                                <Text style={[styles.humidityValue, { color: colors.text }]}>{currentHumidity}%</Text>
                            </View>
                            <View style={[styles.progressBarBg, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.5)' }]}>
                                <LinearGradient
                                    colors={['#3B82F6', '#60A5FA']}
                                    style={[styles.progressBarFill, { width: `${Math.min(parseFloat(currentHumidity) || 0, 100)}%` }]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                />
                            </View>
                        </LinearGradient>
                    </Animated.View>

                    {/* Fan Control - Soft Mint Theme */}
                    <Animated.View style={[styles.fanControlCard, { opacity: fadeAnim, backgroundColor: 'transparent', padding: 0 }]}>
                        <LinearGradient
                            colors={humiditySystem ? (isDark ? colors.cardGradientPrimary : ['#ECFDF5', '#D1FAE5']) : (isDark ? ['#1F2937', '#111827'] : ['#FFFFFF', '#F9FAFB'])}
                            style={{ flex: 1, borderRadius: 20, padding: 18, borderWidth: humiditySystem ? 0 : 1, borderColor: humiditySystem ? 'transparent' : '#E5E7EB' }}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        >
                            <View style={styles.fanHeader}>
                                <Text style={[styles.subTitle, { color: humiditySystem ? (isDark ? '#D1FAE5' : '#047857') : colors.textLight }]}>ระบายอากาศ</Text>
                                <View style={[styles.fanIconBg, { backgroundColor: humiditySystem ? (isDark ? 'rgba(255,255,255,0.1)' : '#D1FAE5') : (isDark ? 'rgba(255,255,255,0.05)' : '#F3F4F6') }]}>
                                    <FontAwesome5 name="fan" size={18} color={humiditySystem ? colors.primary : colors.textLight} />
                                </View>
                            </View>
                            <View style={[styles.toggleContainer, { backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : 'rgba(0,0,0,0.05)' }]}>
                                <TouchableOpacity
                                    style={[
                                        styles.toggleBtn,
                                        humiditySystem && [styles.toggleBtnActive, { backgroundColor: '#fff' }]
                                    ]}
                                    onPress={() => handleToggle(setHumiditySystem, true)}
                                >
                                    <Text style={[styles.toggleText, humiditySystem && [styles.toggleTextActive, { color: colors.primary }]]}>ON</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[
                                        styles.toggleBtn,
                                        !humiditySystem && [styles.toggleBtnInactive, { backgroundColor: isDark ? colors.cardBg : '#FFFFFF' }]
                                    ]}
                                    onPress={() => handleToggle(setHumiditySystem, false)}
                                >
                                    <Text style={[styles.toggleText, !humiditySystem && [styles.toggleTextInactive, { color: colors.text }]]}>OFF</Text>
                                </TouchableOpacity>
                            </View>
                        </LinearGradient>
                    </Animated.View>
                </View>

                <SectionHeader
                    icon={<Ionicons name="power" size={20} color={colors.primary} />}
                    title="สวิตช์หลัก"
                    subtitle="ควบคุมการเปิด-ปิดระบบทั้งหมดของฟาร์มในปุ่มเดียว"
                    iconColor={colors.primary}
                />
                <View style={[styles.masterCard, { shadowColor: colors.primary }]}>
                    <LinearGradient
                        colors={masterSwitch ? (isDark ? colors.cardGradientPrimary : ['#D1FAE5', '#A7F3D0']) : (isDark ? ['#1F2937', '#111827'] : ['#F3F4F6', '#E5E7EB'])}
                        style={styles.masterGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                    >
                        <View style={styles.masterRow}>
                            <View style={styles.masterInfo}>
                                <View style={[
                                    styles.masterIconBg,
                                    { backgroundColor: masterSwitch ? (isDark ? 'rgba(255,255,255,0.1)' : '#fff') : (isDark ? 'rgba(255,255,255,0.05)' : '#D1D5DB') }
                                ]}>
                                    <Ionicons name="flash" size={24} color={masterSwitch ? colors.primary : (isDark ? '#9CA3AF' : '#6B7280')} />
                                </View>
                                <View>
                                    <Text style={[styles.masterText, { color: masterSwitch ? (isDark ? '#D1FAE5' : '#064E3B') : (isDark ? '#fff' : '#000000') }]}>ควบคุมทั้งหมด</Text>
                                    <Text style={[styles.masterSubtext, { color: masterSwitch ? (isDark ? '#6EE7B7' : '#065F46') : (isDark ? '#D1D5DB' : '#4B5563') }]}>{masterSwitch ? 'ระบบกำลังทำงาน' : 'ปิดการทำงานทั้งหมด'}</Text>
                                </View>
                            </View>
                            <Switch
                                value={masterSwitch}
                                onValueChange={handleMasterToggle}
                                trackColor={{ false: isDark ? "#374151" : "#D1D5DB", true: colors.primary }}
                                thumbColor={masterSwitch ? "#fff" : "#f4f3f4"}
                                style={{ transform: [{ scaleX: 1.3 }, { scaleY: 1.3 }] }}
                            />
                        </View>
                    </LinearGradient>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    headerBg: { height: 180, width: '100%' },
    headerOverlay: { flex: 1, padding: 24, paddingTop: 55, justifyContent: 'center' },
    headerPattern: { position: 'absolute', top: 0, right: 0, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.05)', transform: [{ translateX: 50 }, { translateY: -50 }] },
    headerBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, alignSelf: 'flex-start', marginBottom: 10 },
    headerBadgeText: { fontSize: 10, fontWeight: '700', marginLeft: 6, letterSpacing: 1 },
    headerTitle: { fontSize: 36, fontWeight: '800', color: '#fff', textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4, letterSpacing: 1 },
    headerSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.85)', letterSpacing: 3, marginTop: 6, fontWeight: '500' },
    content: { padding: 16, paddingBottom: 100 },
    sectionHeaderContainer: { flexDirection: 'column', alignItems: 'flex-start', marginBottom: 12, marginTop: 16, paddingHorizontal: 4 },
    sectionTitle: { fontSize: 16, fontWeight: '700', marginLeft: 8, letterSpacing: 0.3 },
    sectionSubtitle: { fontSize: 12, fontWeight: '400', marginTop: 2 },
    lightRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
    lightCard: { flex: 1, marginHorizontal: 5, borderRadius: 20, overflow: 'hidden', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, backgroundColor: '#fff' },
    lightGradient: { padding: 18, alignItems: 'center', flex: 1 },
    lightHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
    lightTitle: { fontSize: 14, fontWeight: '700', letterSpacing: 0.3 },
    statusDot: { width: 10, height: 10, borderRadius: 5 },
    emojiContainer: { padding: 15, borderRadius: 20, backgroundColor: '#F3F4F6', position: 'relative' },
    emojiContainerActive: { backgroundColor: 'rgba(245, 158, 11, 0.15)' },
    lightGlow: { position: 'absolute', width: 50, height: 50, borderRadius: 25, opacity: 0.6, top: 10, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 15, elevation: 10 },
    toggleContainer: { flexDirection: 'row', backgroundColor: '#F3F4F6', borderRadius: 14, padding: 4, width: '100%', marginTop: 10, height: 42 },
    toggleBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
    toggleBtnActive: { backgroundColor: COLORS.primary, elevation: 3, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4 },
    toggleBtnInactive: { backgroundColor: '#FFFFFF', elevation: 1 },
    toggleText: { fontSize: 13, fontWeight: '700', color: '#9CA3AF' },
    toggleTextActive: { color: '#fff' },
    toggleTextInactive: { color: COLORS.text },
    humidityContainer: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
    humidityLevelCard: { flex: 1, borderRadius: 20, marginRight: 6, padding: 18, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, backgroundColor: '#fff' },
    fanControlCard: { flex: 1, borderRadius: 20, marginLeft: 6, padding: 18, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, backgroundColor: '#fff' },
    subTitle: { fontSize: 12, color: COLORS.textLight, marginBottom: 8, fontWeight: '600' },
    humidityValueContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    humidityIconBg: { backgroundColor: '#E0F2FE', padding: 8, borderRadius: 10, marginRight: 10 },
    humidityValue: { fontSize: 28, fontWeight: '800', color: COLORS.text },
    progressBarBg: { width: '100%', height: 8, backgroundColor: '#E5E7EB', borderRadius: 4, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 4 },
    fanHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    fanIconBg: { padding: 8, borderRadius: 10 },
    masterCard: { borderRadius: 20, overflow: 'hidden', marginBottom: 20, elevation: 6, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 10 },
    masterGradient: { padding: 22 },
    masterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    masterInfo: { flexDirection: 'row', alignItems: 'center' },
    masterIconBg: { padding: 12, borderRadius: 14, marginRight: 14 },
    masterText: { fontSize: 18, fontWeight: '800' },
    masterSubtext: { fontSize: 12, marginTop: 2, fontWeight: '500' },
});
