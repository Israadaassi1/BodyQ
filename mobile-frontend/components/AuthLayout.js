
import React from 'react';
import { View, StyleSheet, ImageBackground, StatusBar } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';

const AuthLayout = ({ children }) => {
  const { isDark, colors: TC } = useTheme();
    return (
        <View style={[styles.container, { backgroundColor: TC.bg }]}>
            <StatusBar barStyle="light-content" />
            <LinearGradient
                colors={['#241C40', '#6F4BF2', '#241C40']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.background}
            >
                <SafeAreaView style={[styles.safeArea, { backgroundColor: TC.bg }]}>
                    <View style={styles.contentContainer}>
                        {children}
                    </View>
                </SafeAreaView>
            </LinearGradient>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    background: {
        flex: 1,
    },
    safeArea: {
        flex: 1,
    },
    contentContainer: {
        flex: 1,
        padding: 24,
        justifyContent: 'center',
    },
});

export default AuthLayout;