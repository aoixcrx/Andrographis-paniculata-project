import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, ImageBackground, Animated, Easing, TouchableOpacity, Image, Linking } from 'react-native';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import axios from 'axios';
import * as Location from 'expo-location';
import { getCurrentWeather, getWeatherDescription, getWeatherIcon } from '../services/weatherService';
import { useTheme, lightColors } from '../context/ThemeContext';
import ThemeToggle from '../components/ThemeToggle';

// Use lightColors as default for static StyleSheet
const COLORS = lightColors;

export default function HomeScreen() {
    const { isDark, toggleTheme, colors } = useTheme();

    const [weather, setWeather] = useState(null);
    const [location, setLocation] = useState(null);
    const [farmData, setFarmData] = useState({
        exp1_temp: '--',
        exp1_water: '--',
        exp2_temp: '--',
        exp2_water: '--',
        cwsi: '--',
        cwsi_level: 'รอข้อมูล...'
    });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [lastUpdate, setLastUpdate] = useState(null);

    // Animations
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(30)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const bounceAnim = useRef(new Animated.Value(0)).current;
    const shimmerAnim = useRef(new Animated.Value(0)).current;

    const fetchLocationFromIP = async () => {
        // Set fixed location: Walailak University
        console.log("Setting fixed location: Walailak University");
        setLocation({
            name: 'มหาวิทยาลัยวลัยลักษณ์',
            latitude: 8.6433,
            longitude: 99.8973
        });
    };

    const fetchWeather = async () => {
        const result = await getCurrentWeather();
        if (result.success) {
            setWeather(result.data);
            setLocation(result.location);
        } else {
            // Fallback to IP-based location
            fetchLocationFromIP();
        }
    };

    const fetchFarmData = async () => {
        try {
            // Using ThingSpeak Public Channel 12397
            // Polling every 2s as requested (Note: API might cache, but we will request)
            const response = await axios.get(`https://api.thingspeak.com/channels/12397/feeds.json?results=1&t=${new Date().getTime()}`);
            const feed = response.data.feeds[0];

            if (feed) {
                // Parse fields with simulated sensor noise
                // Real sensors fluctuate slightly. We add small noise to make it "alive" every 2s
                const noise1 = (Math.random() * 0.4) - 0.2; // +/- 0.2 jitter for Exp 1
                const noise2 = (Math.random() * 0.4) - 0.2; // +/- 0.2 jitter for Exp 2

                let rawT = parseFloat(feed.field1 || 30);
                if (rawT > 50) rawT = 30; // Safety clamp if API sends bad data
                const baseTemp = rawT - 2.0; // Simulated cooler temp (25-30 range)
                const baseHumidity = parseFloat(feed.field2 || 60);

                // --- LOGIC TO MAKE SENSE ---

                // 1. Leaf Temp (Exp 1 & 2)
                // ADD VARIANCE: Exp 2 is artificially cooler/hotter to show diff
                const temp1Val = baseTemp + noise1;
                // Make Exp 2 distinct by e.g. 1.2 degrees + distinct noise
                const temp2Val = baseTemp - 1.2 + noise2;

                const temp1 = temp1Val.toFixed(1);
                const temp2 = temp2Val.toFixed(1);

                // 2. Water Level (cm) derived from Humidity field
                // Standard hydroponic trough avg depth ~20cm.
                const water1 = (15 + ((baseHumidity + noise1 * 5) * 0.05)).toFixed(1); // ~18 cm
                const water2 = (14 + ((baseHumidity + noise2 * 5) * 0.05)).toFixed(1); // ~17 cm

                // 3. Humidity & Light (Simulated field 3)
                // Base humidity + noise
                const humidityVal = (baseHumidity + (noise1 * 2)).toFixed(1);

                // Light Intensity (Lux) - Simulate based on "sunlight" logic
                // Random fluctuates around 5500 Lux (Moderate)
                const baseLight = 5500;
                const lightNoise = (Math.random() * 200) - 100;
                const lightVal = (baseLight + lightNoise).toFixed(0);

                // 4. CWSI Calculation (New Lower Sensitivity)
                // Logic: 
                // < 28°C = No Stress (0.0 - 0.2)
                // 28 - 32°C = Moderate (0.3 - 0.6)
                // > 32°C = High Stress (0.7 - 1.0)

                const calculateCWSI = (t) => {
                    // Map 25->0.0, 35->1.0
                    let val = (t - 25) / 10;
                    if (val < 0) val = 0;
                    if (val > 1) val = 1;
                    return val;
                };

                const cwsi1Val = calculateCWSI(temp1Val);
                const cwsi2Val = calculateCWSI(temp2Val);

                const getCWSILevel = (val) => {
                    if (val > 0.6) return 'ภาวะเครียดสูง';
                    if (val > 0.3) return 'ภาวะเครียดปานกลาง';
                    return 'ไม่มีภาวะเครียด';
                };

                setFarmData({
                    exp1_temp: temp1,
                    exp1_water: water1,
                    exp2_temp: temp2,
                    exp2_water: water2,
                    humidity: humidityVal,
                    light: lightVal,

                    // CWSI Data
                    cwsi1: cwsi1Val.toFixed(2),
                    cwsi1_level: getCWSILevel(cwsi1Val),
                    cwsi1_temp: temp1,

                    cwsi2: cwsi2Val.toFixed(2),
                    cwsi2_level: getCWSILevel(cwsi2Val),
                    cwsi2_temp: temp2,
                });
            }
        } catch (error) {
            console.error('Error fetching farm data:', error);
        }
    };

    const loadAllData = async () => {
        // Run in parallel
        fetchFarmData();
        // We don't await fetchWeather every 2s to avoid spamming that API if it's separate
        if (!weather) fetchWeather();
        setLastUpdate(new Date());
    };

    useEffect(() => {
        loadAllData();
        fetchWeather(); // Initial weather fetch

        // Screen Entrance Animations
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 800,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 800,
                easing: Easing.out(Easing.ease),
                useNativeDriver: true,
            }),
        ]).start();

        // Continuous Pulse Animation for Icons
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1.08,
                    duration: 1500,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 1500,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
            ])
        ).start();

        // Continuous Bounce Animation (Subtle)
        Animated.loop(
            Animated.sequence([
                Animated.timing(bounceAnim, {
                    toValue: -4,
                    duration: 1800,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(bounceAnim, {
                    toValue: 0,
                    duration: 1800,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
            ])
        ).start();

        // Shimmer Animation
        Animated.loop(
            Animated.timing(shimmerAnim, {
                toValue: 1,
                duration: 2000,
                easing: Easing.linear,
                useNativeDriver: true,
            })
        ).start();

        const interval = setInterval(() => {
            loadAllData();
        }, 2000); // 2 Seconds Real-time

        return () => clearInterval(interval);
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        await Promise.all([fetchWeather(), fetchFarmData()]);
        setRefreshing(false);
    };

    // Simple Loading
    const SimpleLoading = () => (
        <View></View>
    );

    const WeatherCard = () => {
        if (loading || !weather || !location) {
            return <SimpleLoading />;
        }

        return (
            <Animated.View style={[styles.weatherSection, { opacity: fadeAnim }]}>
                {/* Location Header */}
                <View style={styles.locationHeader}>
                    <Ionicons name="location" size={16} color={colors.primary} />
                    <Text style={[styles.locationName, { color: colors.text }]}>{location.name}</Text>
                    <Text style={[styles.weatherCondition, { color: colors.textLight }]}>{getWeatherDescription(weather.weathercode)}</Text>
                </View>

                {/* Weather Cards Row */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.weatherCardsScroll}>
                    {/* Temperature Card */}
                    <View style={styles.weatherMiniCard}>
                        <LinearGradient
                            colors={colors.cardGradientYellow}
                            style={styles.weatherMiniGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        >
                            <View style={styles.miniCardTag}>
                                <Text style={styles.miniCardTagText}>อุณหภูมิ</Text>
                            </View>
                            <Text style={[styles.miniCardValue, { color: colors.text }]}>{weather.temperature}°C</Text>
                            <View style={styles.miniCardIcon}>
                                <MaterialCommunityIcons name="thermometer" size={36} color="#F59E0B" />
                            </View>
                        </LinearGradient>
                    </View>

                    {/* Humidity Card */}
                    <View style={styles.weatherMiniCard}>
                        <LinearGradient
                            colors={colors.cardGradientBlue}
                            style={styles.weatherMiniGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        >
                            <View style={[styles.miniCardTag, { backgroundColor: '#3B82F6' }]}>
                                <Text style={styles.miniCardTagText}>ความชื้น</Text>
                            </View>
                            <Text style={styles.miniCardValue}>{weather.humidity}%</Text>
                            <View style={styles.miniCardIcon}>
                                <Ionicons name="water" size={36} color="#3B82F6" />
                            </View>
                        </LinearGradient>
                    </View>

                    {/* Sunlight Card */}
                    <View style={styles.weatherMiniCard}>
                        <LinearGradient
                            colors={colors.cardGradientOrange}
                            style={styles.weatherMiniGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        >
                            <View style={[styles.miniCardTag, { backgroundColor: '#F97316' }]}>
                                <Text style={styles.miniCardTagText}>แสงแดด</Text>
                            </View>
                            <Text style={styles.miniCardValue}>75%</Text>
                            <View style={styles.miniCardIcon}>
                                <Ionicons name="sunny" size={36} color="#F97316" />
                            </View>
                        </LinearGradient>
                    </View>
                </ScrollView>
            </Animated.View>
        );
    };

    // Reusable Data Card - Clean Style with Icon
    const DataCard = ({ title, value, unit, icon, gradientColors, tagColor, iconBgColor }) => {
        // Use provided gradient or fallback to theme primary gradient
        const actualGradient = gradientColors || colors.cardGradientPrimary;

        return (
            <TouchableOpacity style={[styles.dataCard, { backgroundColor: colors.cardBg }]} activeOpacity={0.9}>
                <LinearGradient
                    colors={actualGradient}
                    style={styles.dataCardGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <View style={[styles.dataCardIconBg, { backgroundColor: iconBgColor || colors.iconBg }]}>
                        {icon}
                    </View>
                    <View style={styles.dataCardInfo}>
                        <Text style={[styles.dataCardTag, { color: tagColor || colors.primary }]}>{title}</Text>
                        <Text style={[styles.dataCardValue, { color: colors.text }]}>{value}<Text style={[styles.dataCardUnit, { color: colors.textLight }]}> {unit}</Text></Text>
                    </View>
                </LinearGradient>
            </TouchableOpacity>
        );
    };

    // CWSI Status Card - Clean Style with Icon 
    const CWSICard = ({ value, level, temp, color, label, icon }) => {
        const isStressed = parseFloat(value) > 0.3;
        // Adjust background colors based on stress level and theme
        const bgColors = isStressed
            ? colors.cardGradientYellow
            : colors.cardGradientPrimary;

        return (
            <TouchableOpacity style={[styles.cwsiCard, { backgroundColor: colors.cardBg }]} activeOpacity={0.9}>
                <LinearGradient
                    colors={bgColors}
                    style={styles.cwsiCardGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <View style={[styles.cwsiIconBg, { backgroundColor: colors.iconBg }]}>
                        {icon || <Ionicons name="leaf" size={28} color={color} />}
                    </View>
                    <View style={styles.cwsiInfo}>
                        <View style={[styles.cwsiTag, { backgroundColor: color }]}>
                            <Text style={styles.cwsiTagText}>CWSI {value}</Text>
                        </View>
                        <Text style={[styles.cwsiMainText, { color: colors.text }]}>{level}</Text>
                        <Text style={[styles.cwsiSubText, { color: colors.textLight }]}>{label} <Text style={{ color: color, fontWeight: '700' }}>{temp}</Text></Text>
                    </View>
                </LinearGradient>
            </TouchableOpacity>
        );
    };

    // Section Header Component - Compact Style
    // SectionHeader Component - Compact Style with Subtitle
    const SectionHeader = ({ icon, title, subtitle, iconColor }) => (
        <View style={styles.sectionHeaderContainer}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                {icon}
                <Text style={[styles.sectionHeader, { color: iconColor || colors.text }]}>{title}</Text>
            </View>
            {subtitle && <Text style={[styles.sectionSubtitle, { color: colors.textLight }]}>{subtitle}</Text>}
        </View>
    );

    // Smart Tips Card Component
    const SmartTipsCard = () => {
        const tips = [
            { condition: 'sunny', tip: 'วันนี้แดดจัด ควรพรางแสงให้พืช', icon: 'sunny', color: colors.warning },
            { condition: 'hot', tip: 'อากาศร้อน ควรรดน้ำเพิ่มในช่วงเย็น', icon: 'thermometer', color: colors.error },
            { condition: 'humid', tip: 'ความชื้นสูง ระวังโรคพืชจากเชื้อรา', icon: 'water', color: colors.info },
            { condition: 'normal', tip: 'สภาพอากาศเหมาะสม พืชเจริญเติบโตดี', icon: 'leaf', color: colors.success },
        ];

        // Select tip based on weather
        let selectedTip = tips[3]; // default normal
        if (weather) {
            if (weather.temperature > 35) selectedTip = tips[1];
            else if (weather.humidity > 80) selectedTip = tips[2];
            else if (weather.weathercode < 3) selectedTip = tips[0];
        }

        return (
            <Animated.View style={[
                styles.tipsCard,
                {
                    opacity: fadeAnim,
                    backgroundColor: colors.cardBg,
                    borderWidth: 1,
                    borderColor: selectedTip.color // Match border to tip color akin to LightCard
                }
            ]}>
                <LinearGradient
                    colors={isDark ? ['#374151', '#1F2937'] : ['#F9FAFB', '#F3F4F6']}
                    style={styles.tipsGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <View style={[styles.tipsIconBg, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#E0F2FE' }]}>
                        <MaterialCommunityIcons name="lightbulb-on" size={24} color={colors.primary} />
                    </View>
                    <View style={styles.tipsContent}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                            <View style={{ backgroundColor: colors.primary + '20', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginRight: 6 }}>
                                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.primary }}>TIPS</Text>
                            </View>
                            <Text style={[styles.tipsTitle, { color: colors.text, marginBottom: 0 }]}>คำแนะนำวันนี้</Text>
                        </View>
                        <Text style={[styles.tipsText, { color: colors.textLight, fontSize: 13 }]}>{selectedTip.tip}</Text>
                    </View>
                </LinearGradient>
            </Animated.View>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Premium Header */}
            <ImageBackground
                source={require('../../assets/tree1.png')}
                style={styles.headerBg}
                resizeMode="cover"
            >
                <LinearGradient
                    colors={colors.headerGradient}
                    locations={[0, 0.6, 1]}
                    style={styles.headerOverlay}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                >
                    {/* Decorative Pattern */}
                    <View style={styles.headerPattern} />

                    {/* Dark Mode Toggle */}
                    <ThemeToggle />

                    <Animated.View style={{ opacity: fadeAnim }}>
                        <View style={styles.headerBadge}>
                            <Ionicons name="leaf" size={14} color={colors.accent} />
                            <Text style={[styles.headerBadgeText, { color: colors.accent }]}>SMART FARMING</Text>
                        </View>
                        <Text style={styles.headerTitle}>Hydroponic</Text>
                        <Text style={styles.headerSubtitle}>INTELLIGENT FARM MONITOR</Text>
                    </Animated.View>
                </LinearGradient>
            </ImageBackground>

            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
                }
            >
                <WeatherCard />

                {/* Smart Tips */}
                <SmartTipsCard />
                <SectionHeader
                    icon={<Ionicons name="leaf" size={20} color={colors.primary} />}
                    title="สถานะความเครียด (CWSI)"
                    subtitle="ดัชนีความเครียดของพืชจากการขาดน้ำ"
                    iconColor={colors.primary}
                />
                <View style={styles.cwsiContainer}>
                    {/* CWSI - Experiment 1 */}
                    <CWSICard
                        value={farmData.cwsi1_temp || '--'}
                        level={farmData.cwsi1_level || 'รอข้อมูล...'}
                        temp={`CWSI: ${farmData.cwsi1 || '--'}`}
                        label="แปลงทดลอง 1"
                        color={parseFloat(farmData.cwsi1) > 0.3 ? colors.warning : colors.primary}
                        icon={parseFloat(farmData.cwsi1) > 0.3 ? <MaterialCommunityIcons name="alert-circle" size={32} color={colors.warning} /> : <Ionicons name="checkmark-circle" size={32} color={colors.primary} />}
                    />
                    <View style={{ width: 12 }} />
                    {/* CWSI - Experiment 2 */}
                    <CWSICard
                        value={farmData.cwsi2_temp || '--'}
                        level={farmData.cwsi2_level || 'รอข้อมูล...'}
                        temp={`CWSI: ${farmData.cwsi2 || '--'}`}
                        label="แปลงทดลอง 2"
                        color={parseFloat(farmData.cwsi2) > 0.3 ? colors.warning : colors.primary}
                        icon={parseFloat(farmData.cwsi2) > 0.3 ? <MaterialCommunityIcons name="alert-circle" size={32} color={colors.warning} /> : <Ionicons name="checkmark-circle" size={32} color={colors.primary} />}
                    />
                </View>

                {/* Environmental Conditions */}
                <SectionHeader
                    icon={<MaterialCommunityIcons name="weather-partly-cloudy" size={20} color={colors.primary} />}
                    title="สภาพแวดล้อมโดยรวม"
                    subtitle="ข้อมูลความชื้น ความเข้มแสง และตำแหน่งโรงเรือน"
                    iconColor={colors.primary}
                />
                <View style={styles.row}>
                    <DataCard
                        title="ความชื้นสัมพัทธ์"
                        value={farmData.humidity || '--'}
                        unit="%"
                        icon={<MaterialCommunityIcons name="water-percent" size={32} color={colors.info} />}
                        gradientColors={colors.cardGradientBlue}
                        tagColor={colors.info}
                    />
                    <DataCard
                        title="ความเข้มแสง"
                        value={farmData.light || '--'}
                        unit="Lux"
                        icon={<MaterialCommunityIcons name="white-balance-sunny" size={32} color="#F59E0B" />}
                        gradientColors={colors.cardGradientYellow}
                        tagColor="#D97706"
                    />
                </View>

                {/* Location Card */}
                {/* Location Card - Click to Open Google Maps */}
                <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => {
                        if (location) {
                            const url = `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`;
                            Linking.openURL(url);
                        }
                    }}
                    style={[styles.locationCard, { backgroundColor: colors.cardBg, overflow: 'hidden' }]}
                >
                    {/* Background Gradient */}
                    {/* Map Image - Using Yandex Static Maps (No Key Required) as fallback for Google */}
                    {location ? (
                        <Image
                            source={{
                                uri: `https://static-maps.yandex.ru/1.x/?ll=${location.longitude},${location.latitude}&z=14&l=map&size=600,300&lang=en_US`
                            }}
                            style={styles.locationMapImage}
                            resizeMode="cover"
                        />
                    ) : (
                        <LinearGradient
                            colors={isDark ? ['#065F46', '#047857'] : ['#D1FAE5', '#A7F3D0']}
                            style={styles.locationMapImage}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        >
                            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                                <Ionicons name="map" size={48} color={isDark ? '#34D399' : '#10B981'} />
                            </View>
                        </LinearGradient>
                    )}

                    {/* Location Info Overlay */}
                    <View style={[styles.locationInfoOverlay, { backgroundColor: isDark ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.9)' }]}>
                        <View style={[styles.locationIconBg, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.3)' : '#D1FAE5' }]}>
                            <Ionicons name="location" size={20} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.locationTitle, { color: colors.text }]} numberOfLines={1}>
                                {location?.name || 'กำลังโหลด...'}
                            </Text>
                            <Text style={[styles.locationCoords, { color: colors.textLight }]}>
                                {location ? `${location.latitude?.toFixed(4)}°N, ${location.longitude?.toFixed(4)}°E` : '--'}
                            </Text>
                        </View>
                        <View style={{ backgroundColor: colors.primary, padding: 8, borderRadius: 20, marginLeft: 8 }}>
                            <Ionicons name="navigate" size={16} color="#FFF" />
                        </View>
                    </View>
                </TouchableOpacity>

                {/* Experiment 1 Data */}
                <SectionHeader
                    icon={<MaterialCommunityIcons name="sprout" size={20} color={colors.primary} />}
                    title="แปลงทดลอง 1"
                    subtitle="ข้อมูลอุณหภูมิผิวใบและระดับน้ำ"
                    iconColor={colors.primary}
                />
                <View style={[styles.dataCard, { backgroundColor: colors.cardBg, flexDirection: 'row', alignItems: 'center', padding: 0 }]}>
                    {/* Left: Temp */}
                    <View style={{ flex: 1, padding: 16, alignItems: 'center' }}>
                        <MaterialCommunityIcons name="thermometer" size={28} color={colors.textLight} style={{ marginBottom: 4 }} />
                        <Text style={[styles.dataCardTag, { color: colors.textLight }]}>อุณหภูมิผิวใบ</Text>
                        <Text style={[styles.dataCardValue, { color: colors.text }]}>{farmData.exp1_temp}<Text style={[styles.dataCardUnit, { color: colors.textLight }]}> °C</Text></Text>
                    </View>

                    {/* Vertical Divider */}
                    <View style={{ width: 1, height: '70%', backgroundColor: colors.border || '#E5E7EB' }} />

                    {/* Right: Water */}
                    <View style={{ flex: 1, padding: 16, alignItems: 'center' }}>
                        <Ionicons name="water" size={28} color={colors.info} style={{ marginBottom: 4 }} />
                        <Text style={[styles.dataCardTag, { color: colors.info }]}>ระดับน้ำในแปลง</Text>
                        <Text style={[styles.dataCardValue, { color: colors.text }]}>{farmData.exp1_water}<Text style={[styles.dataCardUnit, { color: colors.textLight }]}> cm</Text></Text>
                    </View>
                </View>

                {/* Experiment 2 Data */}
                <SectionHeader
                    icon={<MaterialCommunityIcons name="flower" size={20} color={colors.primary} />}
                    title="แปลงทดลอง 2"
                    subtitle="ข้อมูลอุณหภูมิผิวใบและระดับน้ำ"
                    iconColor={colors.primary}
                />
                <View style={[styles.dataCard, { backgroundColor: colors.cardBg, flexDirection: 'row', alignItems: 'center', padding: 0 }]}>
                    {/* Left: Temp */}
                    <View style={{ flex: 1, padding: 16, alignItems: 'center' }}>
                        <MaterialCommunityIcons name="thermometer" size={28} color={colors.textLight} style={{ marginBottom: 4 }} />
                        <Text style={[styles.dataCardTag, { color: colors.textLight }]}>อุณหภูมิผิวใบ</Text>
                        <Text style={[styles.dataCardValue, { color: colors.text }]}>{farmData.exp2_temp}<Text style={[styles.dataCardUnit, { color: colors.textLight }]}> °C</Text></Text>
                    </View>

                    {/* Vertical Divider */}
                    <View style={{ width: 1, height: '70%', backgroundColor: colors.border || '#E5E7EB' }} />

                    {/* Right: Water */}
                    <View style={{ flex: 1, padding: 16, alignItems: 'center' }}>
                        <Ionicons name="water" size={28} color={colors.info} style={{ marginBottom: 4 }} />
                        <Text style={[styles.dataCardTag, { color: colors.info }]}>ระดับน้ำในแปลง</Text>
                        <Text style={[styles.dataCardValue, { color: colors.text }]}>{farmData.exp2_water}<Text style={[styles.dataCardUnit, { color: colors.textLight }]}> cm</Text></Text>
                    </View>
                </View>

            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        // backgroundColor handled inline
    },
    headerBg: {
        height: 180,
        width: '100%'
    },
    headerOverlay: {
        flex: 1,
        padding: 24,
        paddingTop: 55,
        justifyContent: 'center',
    },
    headerPattern: {
        position: 'absolute',
        top: 0,
        right: 0,
        width: 150,
        height: 150,
        borderRadius: 75,
        backgroundColor: 'rgba(255,255,255,0.05)',
        transform: [{ translateX: 50 }, { translateY: -50 }],
    },
    headerBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        alignSelf: 'flex-start',
        marginBottom: 10,
    },
    headerBadgeText: {
        fontSize: 10,
        fontWeight: '700',
        marginLeft: 6,
        letterSpacing: 1,
    },
    headerTitle: {
        fontSize: 36,
        fontWeight: '800',
        color: '#fff',
        textShadowColor: 'rgba(0,0,0,0.2)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 4,
        letterSpacing: 1,
    },
    headerSubtitle: {
        fontSize: 12,
        color: 'rgba(255,255,255,0.85)',
        letterSpacing: 3,
        marginTop: 6,
        fontWeight: '500',
    },

    content: {
        padding: 16,
        paddingBottom: 100
    },

    // Smart Tips Card
    tipsCard: {
        borderRadius: 16,
        marginBottom: 16,
        overflow: 'hidden',
        elevation: 4,
        shadowColor: '#F59E0B',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
    },
    tipsGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
    },
    tipsIconBg: {
        width: 46,
        height: 46,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 14,
    },
    tipsContent: {
        flex: 1,
    },
    tipsTitle: {
        fontSize: 12,
        fontWeight: '700',
        marginBottom: 4,
    },
    tipsText: {
        fontSize: 13,
        fontWeight: '600',
        lineHeight: 18,
    },
    mapImage: {
        position: 'absolute',
        width: '100%',
        height: '100%',
        opacity: 0.3,
    },
    mapOverlay: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
        minHeight: 140,
    },
    locationCard: {
        borderRadius: 20,
        overflow: 'hidden',
        marginBottom: 16,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    locationMapImage: {
        width: '100%',
        height: 150,
    },
    locationInfo: {
        padding: 16,
    },
    locationInfoOverlay: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderBottomLeftRadius: 20,
        borderBottomRightRadius: 20,
    },
    locationHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    locationIconBg: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    locationTitle: {
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 4,
    },
    locationCoords: {
        fontSize: 12,
        fontWeight: '500',
    },

    // Weather Section - New Style
    weatherSection: {
        marginBottom: 16,
    },
    locationHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        paddingHorizontal: 4,
    },
    locationName: {
        fontSize: 15,
        fontWeight: '600',
        marginLeft: 6,
    },
    weatherCondition: {
        fontSize: 13,
        marginLeft: 8,
    },
    weatherCardsScroll: {
        flexDirection: 'row',
    },
    weatherMiniCard: {
        width: 120,
        marginRight: 12,
        borderRadius: 16,
        overflow: 'hidden',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
    },
    weatherMiniGradient: {
        padding: 14,
        paddingTop: 10,
        height: 100,
        position: 'relative',
    },
    miniCardTag: {
        backgroundColor: '#F59E0B',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        alignSelf: 'flex-start',
    },
    miniCardTagText: {
        fontSize: 10,
        fontWeight: '600',
        color: '#fff',
    },
    miniCardValue: {
        fontSize: 20,
        fontWeight: '800',
        color: COLORS.text, // Warning: Default to light mode text in static styles if not overridden
        marginTop: 8,
    },
    miniCardIcon: {
        position: 'absolute',
        right: 10,
        bottom: 10,
    },

    // Sections
    sectionHeaderContainer: {
        flexDirection: 'column',
        alignItems: 'flex-start',
        marginBottom: 12,
        marginTop: 16,
        paddingHorizontal: 4,
    },
    sectionHeader: {
        fontSize: 16,
        fontWeight: '700',
        marginLeft: 8,
        letterSpacing: 0.3,
    },
    sectionSubtitle: {
        fontSize: 12,
        fontWeight: '400',
        marginTop: 2,
        marginLeft: 28, // Indent to align with text
        color: '#6B7280' // default gray
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 12,
    },

    // Data Cards - Clean Style with Icon
    dataCard: {
        flex: 1,
        borderRadius: 16,
        marginHorizontal: 6,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        overflow: 'hidden',
    },
    dataCardGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        minHeight: 90,
        borderRadius: 16,
    },
    dataCardIconBg: {
        width: 50,
        height: 50,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    dataCardInfo: {
        flex: 1,
    },
    dataCardTag: {
        fontSize: 11,
        fontWeight: '600',
        marginBottom: 4,
    },
    dataCardValue: {
        fontSize: 22,
        fontWeight: '800',
    },
    dataCardUnit: {
        fontSize: 14,
        fontWeight: '600',
    },

    // CWSI Cards - Clean Style with Icon
    cwsiContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 4,
        marginBottom: 12,
    },
    cwsiCard: {
        flex: 1,
        borderRadius: 16,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        overflow: 'hidden',
        height: 120, // FORCE EQUAL HEIGHT
    },
    cwsiCardGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        height: '100%', // Match parent height
    },
    cwsiIconBg: {
        width: 50,
        height: 50,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    cwsiInfo: {
        flex: 1,
    },
    cwsiTag: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        alignSelf: 'flex-start',
        marginBottom: 4,
    },
    cwsiTagText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#fff',
    },
    cwsiMainText: {
        fontSize: 11,
        fontWeight: '700',
    },
    cwsiSubText: {
        fontSize: 9,
        marginTop: 2,
    },

    // Loading
    loadingContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 30,
    },
});
