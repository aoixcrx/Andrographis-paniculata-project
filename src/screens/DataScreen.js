import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Dimensions, Alert, ActivityIndicator, Animated, Platform, UIManager, ImageBackground } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import axios from 'axios';
import { read, utils } from 'xlsx';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme, lightColors } from '../context/ThemeContext';
import ThemeToggle from '../components/ThemeToggle';

const screenWidth = Dimensions.get('window').width;
const COLORS = lightColors;

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function DataScreen() {
    const { isDark, colors } = useTheme();
    const [activeTab, setActiveTab] = useState('thingspeak');
    const [loading, setLoading] = useState(false);
    const [chartData, setChartData] = useState(null);
    const [fileName, setFileName] = useState('');

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }).start();
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.08, duration: 1000, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
            ])
        ).start();
    }, []);

    const CHANNEL_ID = '12397';

    const fetchThingSpeak = async () => {
        setLoading(true);
        setActiveTab('thingspeak');
        try {
            const response = await axios.get(`https://api.thingspeak.com/channels/${CHANNEL_ID}/feeds.json?results=10`);
            const feeds = response.data.feeds;

            if (!feeds || feeds.length === 0) {
                Alert.alert('ไม่พบข้อมูล', 'ไม่มีข้อมูลใน Channel นี้');
                setLoading(false);
                return;
            }

            const labels = feeds.map((feed, index) => `${index + 1}`);
            const data = feeds.map(feed => parseFloat(feed.field1) || 0);

            setChartData({
                labels,
                datasets: [{ data, color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`, strokeWidth: 3 }],
            });
        } catch (error) {
            console.error('Error fetching ThingSpeak:', error);
            Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถดึงข้อมูลจาก ThingSpeak ได้\n' + (error.message || 'กรุณาลองใหม่อีกครั้ง'));
        } finally {
            setLoading(false);
        }
    };

    const pickDocument = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel', 'text/csv'],
                copyToCacheDirectory: true
            });

            if (result.canceled) return;

            setLoading(true);
            setActiveTab('excel');
            const fileUri = result.assets[0].uri;
            setFileName(result.assets[0].name);

            const fileData = await FileSystem.readAsStringAsync(fileUri, { encoding: FileSystem.EncodingType.Base64 });
            const workbook = read(fileData, { type: 'base64' });
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = utils.sheet_to_json(worksheet, { header: 1 });

            if (!jsonData || jsonData.length < 2) {
                Alert.alert('ข้อมูลไม่ถูกต้อง', 'ไฟล์ต้องมีข้อมูลอย่างน้อย 2 แถว');
                setLoading(false);
                return;
            }

            const labels = jsonData.slice(1, 11).map((row, index) => `${index + 1}`);
            const data = jsonData.slice(1, 11).map(row => {
                const value = parseFloat(row[1]);
                return isNaN(value) ? 0 : value;
            });

            setChartData({
                labels,
                datasets: [{ data, color: (opacity = 1) => `rgba(245, 158, 11, ${opacity})`, strokeWidth: 3 }],
            });
        } catch (error) {
            console.error('Error reading file:', error);
            Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถอ่านไฟล์ได้\n' + (error.message || 'กรุณาลองใหม่อีกครั้ง'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Premium Header - Same as Other Screens */}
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
                    <View style={styles.headerPattern} />
                    <ThemeToggle />

                    <Animated.View style={{ opacity: fadeAnim }}>
                        <View style={styles.headerBadge}>
                            <Ionicons name="analytics" size={14} color={colors.accent} />
                            <Text style={[styles.headerBadgeText, { color: colors.accent }]}>DATA ANALYTICS</Text>
                        </View>
                        <Text style={styles.headerTitle}>CWSI Data</Text>
                        <Text style={styles.headerSubtitle}>INSIGHTS & VISUALIZATION</Text>
                    </Animated.View>
                </LinearGradient>
            </ImageBackground>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                {/* Data Source Cards */}
                <Animated.View style={{ opacity: fadeAnim }}>
                    <View style={styles.sectionHeader}>
                        <Ionicons name="server" size={20} color={colors.primary} />
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>แหล่งข้อมูล</Text>
                    </View>
                    <Text style={[styles.sectionDesc, { color: colors.textLight }]}>เลือกวิธีการดึงข้อมูล CWSI เพื่อแสดงผลในกราฟ</Text>

                    <View style={styles.sourceCardsRow}>
                        {/* Live API Card */}
                        <View style={[styles.sourceCard, activeTab === 'thingspeak' && styles.sourceCardActive]}>
                            <LinearGradient
                                colors={activeTab === 'thingspeak'
                                    ? (isDark ? ['#065F46', '#10B981'] : ['#D1FAE5', '#A7F3D0'])
                                    : (isDark ? ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.02)'] : ['#F9FAFB', '#F3F4F6'])
                                }
                                style={styles.sourceCardGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                            >
                                <View style={[styles.sourceIconBg, { backgroundColor: activeTab === 'thingspeak' ? '#10B981' : (isDark ? '#374151' : '#E5E7EB') }]}>
                                    <MaterialCommunityIcons name="cloud-sync" size={32} color={activeTab === 'thingspeak' ? '#fff' : colors.textLight} />
                                </View>
                                <Text style={[styles.sourceCardTitle, { color: activeTab === 'thingspeak' ? colors.primary : colors.textLight }]}>Live API</Text>
                                <Text style={[styles.sourceCardDesc, { color: activeTab === 'thingspeak' ? (isDark ? '#D1FAE5' : '#065F46') : colors.textLight }]}>ThingSpeak Cloud</Text>
                                <Text style={[styles.sourceCardInfo, { color: activeTab === 'thingspeak' ? (isDark ? '#A7F3D0' : '#047857') : colors.textLight }]}>ข้อมูลเรียลไทม์</Text>
                            </LinearGradient>
                        </View>

                        {/* File Import Card */}
                        <View style={[styles.sourceCard, activeTab === 'excel' && styles.sourceCardActive]}>
                            <LinearGradient
                                colors={activeTab === 'excel'
                                    ? (isDark ? ['#B45309', '#F59E0B'] : ['#FEF3C7', '#FDE68A'])
                                    : (isDark ? ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.02)'] : ['#F9FAFB', '#F3F4F6'])
                                }
                                style={styles.sourceCardGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                            >
                                <View style={[styles.sourceIconBg, { backgroundColor: activeTab === 'excel' ? '#F59E0B' : (isDark ? '#374151' : '#E5E7EB') }]}>
                                    <MaterialCommunityIcons name="file-excel" size={32} color={activeTab === 'excel' ? '#fff' : colors.textLight} />
                                </View>
                                <Text style={[styles.sourceCardTitle, { color: activeTab === 'excel' ? colors.accent : colors.textLight }]}>Import File</Text>
                                <Text style={[styles.sourceCardDesc, { color: activeTab === 'excel' ? (isDark ? '#FEF3C7' : '#92400E') : colors.textLight }]}>Excel / CSV</Text>
                                <Text style={[styles.sourceCardInfo, { color: activeTab === 'excel' ? (isDark ? '#FDE68A' : '#B45309') : colors.textLight }]}>ข้อมูลย้อนหลัง</Text>
                            </LinearGradient>
                        </View>
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.buttonRow}>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={fetchThingSpeak}
                            style={[styles.actionButton, { flex: 1, marginRight: 8 }]}
                        >
                            <LinearGradient
                                colors={['#10B981', '#059669']}
                                style={styles.actionButtonGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                            >
                                <Ionicons name="cloud-download" size={20} color="#fff" />
                                <Text style={styles.actionButtonText}>โหลดจาก API</Text>
                            </LinearGradient>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={pickDocument}
                            style={[styles.actionButton, { flex: 1, marginLeft: 8 }]}
                        >
                            <LinearGradient
                                colors={['#F59E0B', '#D97706']}
                                style={styles.actionButtonGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                            >
                                <Ionicons name="folder-open" size={20} color="#fff" />
                                <Text style={styles.actionButtonText}>เลือกไฟล์</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>

                    {/* File Name Display */}
                    {fileName && (
                        <View style={[styles.fileNameBadge, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.1)' : '#FFFBEB', borderColor: isDark ? 'rgba(245, 158, 11, 0.3)' : '#FDE68A' }]}>
                            <Ionicons name="document" size={16} color={colors.accent} />
                            <Text style={[styles.fileNameText, { color: colors.accent }]}>{fileName}</Text>
                            <TouchableOpacity
                                onPress={() => {
                                    setFileName('');
                                    setChartData(null);
                                    setActiveTab('thingspeak');
                                }}
                                style={styles.deleteFileButton}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="close-circle" size={20} color={colors.accent} />
                            </TouchableOpacity>
                        </View>
                    )}
                </Animated.View>

                {/* Loading State */}
                {loading && (
                    <Animated.View style={[styles.loadingCard, { transform: [{ scale: pulseAnim }], backgroundColor: colors.cardBg, borderColor: colors.border }]}>
                        <LinearGradient
                            colors={isDark ? ['rgba(16, 185, 129, 0.1)', 'rgba(16, 185, 129, 0.05)'] : ['#ECFDF5', '#fff']}
                            style={styles.loadingGradient}
                        >
                            <View style={[styles.loadingIconBg, { backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2)' : colors.primary + '15' }]}>
                                <ActivityIndicator size="large" color={colors.primary} />
                            </View>
                            <Text style={[styles.loadingText, { color: colors.text }]}>กำลังประมวลผล...</Text>
                            <Text style={[styles.loadingSubtext, { color: colors.textLight }]}>กรุณารอสักครู่</Text>
                        </LinearGradient>
                    </Animated.View>
                )}

                {/* Chart Display */}
                {chartData && !loading && (
                    <Animated.View style={{ opacity: fadeAnim, marginTop: 24 }}>
                        <LinearGradient
                            colors={isDark ? ['rgba(16, 185, 129, 0.08)', 'rgba(16, 185, 129, 0.03)'] : ['#ECFDF5', '#fff']}
                            style={[styles.chartContainer, { borderColor: isDark ? 'rgba(16, 185, 129, 0.2)' : '#D1FAE5' }]}
                        >
                            {/* Chart Header */}
                            <View style={styles.chartHeader}>
                                <LinearGradient
                                    colors={isDark ? ['#047857', '#10B981'] : ['#10B981', '#34D399']}
                                    style={styles.chartIconGradient}
                                >
                                    <Ionicons name="analytics" size={24} color="#fff" />
                                </LinearGradient>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.chartTitle, { color: colors.text }]}>Data Visualization</Text>
                                    <Text style={[styles.chartSubtitle, { color: colors.textLight }]}>แนวโน้มค่า CWSI</Text>
                                </View>
                            </View>

                            {/* Chart */}
                            <View style={[styles.chartWrapper, { backgroundColor: isDark ? 'rgba(0,0,0,0.1)' : '#fff' }]}>
                                <LineChart
                                    data={chartData}
                                    width={screenWidth - 80}
                                    height={260}
                                    chartConfig={{
                                        backgroundColor: 'transparent',
                                        backgroundGradientFrom: isDark ? '#1F2937' : '#fff',
                                        backgroundGradientTo: isDark ? '#1F2937' : '#fff',
                                        decimalPlaces: 1,
                                        color: (opacity = 1) => activeTab === 'thingspeak' ? `rgba(16, 185, 129, ${opacity})` : `rgba(245, 158, 11, ${opacity})`,
                                        labelColor: () => colors.textLight,
                                        style: { borderRadius: 16 },
                                        propsForDots: { r: '6', strokeWidth: '3', stroke: activeTab === 'thingspeak' ? colors.primary : colors.accent, fill: '#fff' },
                                        propsForBackgroundLines: { strokeDasharray: '5', stroke: colors.border, strokeWidth: 1 },
                                    }}
                                    bezier
                                    style={styles.chart}
                                />
                            </View>

                            {/* Stats Row */}
                            <View style={[styles.statsRow, { borderColor: colors.border }]}>
                                <View style={styles.statItem}>
                                    <LinearGradient
                                        colors={isDark ? ['#065F46', '#047857'] : ['#D1FAE5', '#ECFDF5']}
                                        style={styles.statIconBg}
                                    >
                                        <Ionicons name="trending-up" size={20} color={colors.primary} />
                                    </LinearGradient>
                                    <Text style={[styles.statLabel, { color: colors.textLight }]}>สูงสุด</Text>
                                    <Text style={[styles.statValue, { color: colors.primary }]}>{Math.max(...chartData.datasets[0].data).toFixed(1)}</Text>
                                </View>

                                <View style={[styles.statItem, styles.statItemBorder, { borderColor: colors.border }]}>
                                    <LinearGradient
                                        colors={isDark ? ['#B45309', '#D97706'] : ['#FEF3C7', '#FDE68A']}
                                        style={styles.statIconBg}
                                    >
                                        <Ionicons name="analytics" size={20} color={colors.accent} />
                                    </LinearGradient>
                                    <Text style={[styles.statLabel, { color: colors.textLight }]}>เฉลี่ย</Text>
                                    <Text style={[styles.statValue, { color: colors.accent }]}>{(chartData.datasets[0].data.reduce((a, b) => a + b, 0) / chartData.datasets[0].data.length).toFixed(1)}</Text>
                                </View>

                                <View style={styles.statItem}>
                                    <LinearGradient
                                        colors={isDark ? ['#991B1B', '#DC2626'] : ['#FEE2E2', '#FECACA']}
                                        style={styles.statIconBg}
                                    >
                                        <Ionicons name="trending-down" size={20} color={colors.error} />
                                    </LinearGradient>
                                    <Text style={[styles.statLabel, { color: colors.textLight }]}>ต่ำสุด</Text>
                                    <Text style={[styles.statValue, { color: colors.error }]}>{Math.min(...chartData.datasets[0].data).toFixed(1)}</Text>
                                </View>
                            </View>
                        </LinearGradient>
                    </Animated.View>
                )}

                {/* Help Section */}
                {!chartData && !loading && (
                    <View style={[styles.helpCard, { backgroundColor: isDark ? 'rgba(59, 130, 246, 0.1)' : '#EFF6FF', borderColor: isDark ? 'rgba(59, 130, 246, 0.3)' : '#BFDBFE' }]}>
                        <Ionicons name="information-circle" size={24} color={colors.info} />
                        <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={[styles.helpTitle, { color: colors.text }]}>วิธีใช้งาน</Text>
                            <Text style={[styles.helpText, { color: colors.textLight }]}>
                                • กดปุ่ม "โหลดจาก API" เพื่อดึงข้อมูลเรียลไทม์{'\n'}
                                • กดปุ่ม "เลือกไฟล์" เพื่อนำเข้าไฟล์ Excel/CSV
                            </Text>
                        </View>
                    </View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerBg: {
        height: 180,
        width: '100%',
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
        width: 200,
        height: 200,
        borderRadius: 100,
        backgroundColor: 'rgba(255, 255, 255, 0.03)',
    },
    headerBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.2)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        alignSelf: 'flex-start',
        marginBottom: 12,
    },
    headerBadgeText: {
        fontSize: 11,
        fontWeight: '800',
        marginLeft: 6,
        letterSpacing: 1,
    },
    headerTitle: {
        fontSize: 32,
        fontWeight: '800',
        color: '#fff',
        marginBottom: 4,
    },
    headerSubtitle: {
        fontSize: 13,
        color: 'rgba(255,255,255,0.85)',
        fontWeight: '600',
    },
    content: {
        padding: 20,
        paddingTop: 28,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
        gap: 8,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
    },
    sectionDesc: {
        fontSize: 13,
        marginBottom: 16,
        lineHeight: 20,
    },
    sourceCardsRow: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: 16,
    },
    sourceCard: {
        flex: 1,
        borderRadius: 24,
        overflow: 'hidden',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    sourceCardActive: {
        elevation: 6,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    sourceCardGradient: {
        padding: 20,
        alignItems: 'center',
        minHeight: 140,
        justifyContent: 'center',
    },
    sourceIconBg: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    sourceCardTitle: {
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 4,
    },
    sourceCardDesc: {
        fontSize: 12,
        fontWeight: '600',
        marginBottom: 4,
    },
    sourceCardInfo: {
        fontSize: 11,
        fontWeight: '500',
    },
    buttonRow: {
        flexDirection: 'row',
        gap: 16,
    },
    actionButton: {
        borderRadius: 16,
        overflow: 'hidden',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
    },
    actionButtonGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
        paddingHorizontal: 24,
        gap: 8,
    },
    actionButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
    },
    fileNameBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderRadius: 16,
        marginTop: 12,
        borderWidth: 1,
        gap: 8,
    },
    fileNameText: {
        fontSize: 13,
        fontWeight: '600',
        flex: 1,
    },
    deleteFileButton: {
        marginLeft: 8,
        padding: 2,
    },
    loadingCard: {
        borderRadius: 24,
        marginTop: 24,
        borderWidth: 1,
        overflow: 'hidden',
    },
    loadingGradient: {
        padding: 32,
        alignItems: 'center',
        borderRadius: 24,
    },
    loadingIconBg: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    loadingText: {
        fontSize: 16,
        fontWeight: '600',
    },
    loadingSubtext: {
        fontSize: 13,
        fontWeight: '500',
        marginTop: 6,
    },
    chartContainer: {
        borderRadius: 24,
        padding: 20,
        borderWidth: 1,
    },
    chartHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
        gap: 12,
    },
    chartIconGradient: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
    },
    chartTitle: {
        fontSize: 18,
        fontWeight: '700',
    },
    chartSubtitle: {
        fontSize: 12,
        fontWeight: '500',
        marginTop: 2,
    },
    chartWrapper: {
        borderRadius: 16,
        padding: 8,
        marginBottom: 16,
    },
    chart: {
        borderRadius: 12,
        marginVertical: 8,
    },
    statsRow: {
        flexDirection: 'row',
        paddingTop: 16,
        borderTopWidth: 1,
    },
    statItem: {
        flex: 1,
        alignItems: 'center',
    },
    statItemBorder: {
        borderLeftWidth: 1,
        borderRightWidth: 1,
    },
    statIconBg: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    statLabel: {
        fontSize: 11,
        fontWeight: '600',
        marginBottom: 4,
    },
    statValue: {
        fontSize: 22,
        fontWeight: '800',
    },
    helpCard: {
        flexDirection: 'row',
        padding: 16,
        borderRadius: 16,
        marginTop: 24,
        borderWidth: 1,
    },
    helpTitle: {
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 6,
    },
    helpText: {
        fontSize: 13,
        lineHeight: 20,
    },
});
