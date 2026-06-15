using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using NAudio.Wave;
using Windows.Media.Control;
using Microsoft.Web.WebView2.Core;

namespace Harmony
{
    public partial class MainWindow : Window
    {
        private WasapiLoopbackCapture? capture;
        private float[] audioBuffer = new float[1024];
        private double[] barHeights = Array.Empty<double>();
        private GlobalSystemMediaTransportControlsSessionManager? smtcManager;
        private bool isMiniMode = false;
        private Brush themeBrush = Brushes.White;
        private double currentProgress = 0; 

        public MainWindow()
        {
            InitializeComponent();
            _ = StartSMTC();
            StartAudioCapture();
            
            DoubleAnimation da = new DoubleAnimation(0, 360, TimeSpan.FromSeconds(25)) { RepeatBehavior = RepeatBehavior.Forever };
            TextOrbitRotation.BeginAnimation(RotateTransform.AngleProperty, da);

            CompositionTarget.Rendering += (s, e) => {
                UpdateProgressValue();
                RenderVisualizers();
            };
        }

        private void UpdateProgressValue() {
            try {
                var s = smtcManager?.GetCurrentSession();
                if (s != null) {
                    var t = s.GetTimelineProperties();
                    if (t.EndTime.TotalSeconds > 0)
                        currentProgress = t.Position.TotalSeconds / t.EndTime.TotalSeconds;
                }
            } catch { }
        }

        private void RenderVisualizers()
        {
            if (!isMiniMode && VisualizerCanvas.ActualWidth > 0)
            {
                DrawingGroup dg = new DrawingGroup();
                using (DrawingContext dc = dg.Open())
                {
                    double h = VisualizerCanvas.ActualHeight, w = VisualizerCanvas.ActualWidth;
                    int bars = (int)(w / 10);
                    if (barHeights.Length != bars) barHeights = new double[bars];
                    for (int i = 0; i < bars; i++)
                    {
                        float max = 0;
                        int startIdx = i * (audioBuffer.Length / bars);
                        for (int j = 0; j < (audioBuffer.Length / bars) && (startIdx + j) < audioBuffer.Length; j++)
                            max = Math.Max(max, Math.Abs(audioBuffer[startIdx + j]));
                        double targetH = Math.Pow(max, 0.5) * h * 1.1;
                        barHeights[i] += (targetH - barHeights[i]) * 0.2;
                        Brush b = themeBrush.Clone();
                        b.Opacity = ((double)i / bars) <= currentProgress ? 1.0 : 0.25;
                        dc.DrawRoundedRectangle(b, null, new Rect(i * 10, h - Math.Max(4, barHeights[i]), 7, Math.Max(4, barHeights[i])), 2, 2);
                    }
                }
                VisualizerCanvas.Background = new ImageBrush(new DrawingImage(dg));
            }
            else if (isMiniMode)
            {
                MiniVisualizerCanvas.Children.Clear();
                int bars = 64; 
                double radiusBase = 45; // Tighter circle
                for (int i = 0; i < bars; i++)
                {
                    float max = 0;
                    int startIdx = i * (audioBuffer.Length / bars);
                    for (int j = 0; j < (audioBuffer.Length / bars) && (startIdx + j) < audioBuffer.Length; j++)
                        max = Math.Max(max, Math.Abs(audioBuffer[startIdx + j]));

                    double barH = Math.Pow(max, 0.5) * 35;
                    double angle = (i * (360.0 / bars)) - 90;
                    double rad = angle * (Math.PI / 180);
                    Line l = new Line {
                        X1 = 110 + radiusBase * Math.Cos(rad),
                        Y1 = 110 + radiusBase * Math.Sin(rad),
                        X2 = 110 + (radiusBase + Math.Max(2, barH)) * Math.Cos(rad),
                        Y2 = 110 + (radiusBase + Math.Max(2, barH)) * Math.Sin(rad),
                        Stroke = themeBrush, StrokeThickness = 2.5,
                        StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round,
                        Opacity = ((double)i / bars) <= currentProgress ? 1.0 : 0.3
                    };
                    MiniVisualizerCanvas.Children.Add(l);
                }
            }
        }

        private void ExtractColor(BitmapSource bitmap)
        {
            try {
                var cb = new CroppedBitmap(bitmap, new Int32Rect((int)bitmap.PixelWidth/2, (int)bitmap.PixelHeight/2, 1, 1));
                byte[] pixel = new byte[4]; cb.CopyPixels(pixel, 4, 0);
                Color avg = Color.FromRgb(pixel[2], pixel[1], pixel[0]);
                double lum = (0.299 * avg.R + 0.587 * avg.G + 0.114 * avg.B) / 255;
                Color theme = lum > 0.45 ? Color.FromRgb(30, 30, 30) : Color.FromRgb(255, 255, 255);
                themeBrush = new SolidColorBrush(theme);
                
                TrackTitle.Foreground = TrackArtist.Foreground = CloseBtn.Foreground = PrevBtn.Foreground = NextBtn.Foreground = themeBrush;
                PlayPauseIcon.Fill = MiniPlayPauseIcon.Fill = MiniWaveCircle.Fill = themeBrush;
                ExpandIcon.Stroke = themeBrush;
                BackgroundOverlay.Fill = new SolidColorBrush(Color.FromArgb(200, (byte)(avg.R/6), (byte)(avg.G/6), (byte)(avg.B/6)));
                UpdateCircularText(TrackTitle.Text, TrackArtist.Text);
            } catch { themeBrush = Brushes.White; }
        }

        private void UpdateCircularText(string title, string artist)
        {
            CircularTextCanvas.Children.Clear();
            string text = $"{title}  •  {artist}  •  ".ToUpper();
            if (text.Length < 30) text += text;
            double radius = 90; 
            double angleStep = 360.0 / text.Length;
            for (int i = 0; i < text.Length; i++)
            {
                TextBlock tb = new TextBlock { Text = text[i].ToString(), FontSize = 11, FontWeight = FontWeights.Bold, Foreground = themeBrush };
                double angle = i * angleStep;
                double rad = angle * (Math.PI / 180);
                double x = 110 + radius * Math.Cos(rad) - 5;
                double y = 110 + radius * Math.Sin(rad) - 5;
                tb.RenderTransform = new RotateTransform(angle + 90, 5, 5);
                Canvas.SetLeft(tb, x); Canvas.SetTop(tb, y);
                CircularTextCanvas.Children.Add(tb);
            }
        }

        private async Task StartSMTC() { 
            smtcManager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync(); 
            smtcManager.CurrentSessionChanged += (s, e) => UpdateSession(); 
            UpdateSession(); 
        }

        private void UpdateSession() { 
            var s = smtcManager?.GetCurrentSession(); 
            if (s == null) return;
            s.MediaPropertiesChanged += (se, ev) => Dispatcher.Invoke(async () => {
                var p = await s.TryGetMediaPropertiesAsync();
                if (p == null) return;
                TrackTitle.Text = p.Title; TrackArtist.Text = p.Artist;
                if (p.Thumbnail != null) {
                    using var stream = await p.Thumbnail.OpenReadAsync();
                    var b = new BitmapImage(); b.BeginInit(); b.StreamSource = stream.AsStreamForRead(); b.CacheOption = BitmapCacheOption.OnLoad; b.EndInit();
                    BackgroundImage.Source = AlbumArtDisplay.Source = b; ExtractColor(b);
                }
            });
            s.PlaybackInfoChanged += (se, ev) => Dispatcher.Invoke(() => {
                bool isPlaying = s.GetPlaybackInfo().PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
                var geo = Geometry.Parse(isPlaying ? "M 0,0 H 6 V 20 H 0 Z M 12,0 H 18 V 20 H 12 Z" : "M 0,0 L 18,11 L 0,22 Z");
                MiniPlayPauseIcon.Data = PlayPauseIcon.Data = geo;
            });
        }

        private void ToggleMiniMode_Click(object sender, RoutedEventArgs e) {
            isMiniMode = !isMiniMode;
            if (isMiniMode) { 
                MainContentGrid.Visibility = Visibility.Collapsed; MiniModeGrid.Visibility = Visibility.Visible; 
                MasterClip.RadiusX = MasterClip.RadiusY = 110; // Perfect circle for 220px
                ThemeBorder.CornerRadius = new CornerRadius(110);
                Width = Height = 220; 
            }
            else { 
                MiniModeGrid.Visibility = Visibility.Collapsed; MainContentGrid.Visibility = Visibility.Visible; 
                MasterClip.RadiusX = MasterClip.RadiusY = 20; 
                ThemeBorder.CornerRadius = new CornerRadius(20);
                Width = 550; Height = 250; 
            }
        }

        private void OpenYTMusic_Click(object sender, RoutedEventArgs e)
        {
            if (isMiniMode) ToggleMiniMode_Click(null, null); // Disable mini mode if active
            YTMusicModal.Visibility = Visibility.Visible;
            MainContentGrid.Visibility = Visibility.Collapsed;
            
            DoubleAnimation widthAnim = new DoubleAnimation(this.Width, 900, TimeSpan.FromMilliseconds(300)) { EasingFunction = new CubicEase() { EasingMode = EasingMode.EaseOut } };
            DoubleAnimation heightAnim = new DoubleAnimation(this.Height, 600, TimeSpan.FromMilliseconds(300)) { EasingFunction = new CubicEase() { EasingMode = EasingMode.EaseOut } };
            this.BeginAnimation(Window.WidthProperty, widthAnim);
            this.BeginAnimation(Window.HeightProperty, heightAnim);
        }

        private void CloseYTMusic_Click(object sender, RoutedEventArgs e)
        {
            YTMusicModal.Visibility = Visibility.Collapsed;
            MainContentGrid.Visibility = Visibility.Visible;

            DoubleAnimation widthAnim = new DoubleAnimation(this.Width, 550, TimeSpan.FromMilliseconds(300)) { EasingFunction = new CubicEase() { EasingMode = EasingMode.EaseOut } };
            DoubleAnimation heightAnim = new DoubleAnimation(this.Height, 250, TimeSpan.FromMilliseconds(300)) { EasingFunction = new CubicEase() { EasingMode = EasingMode.EaseOut } };
            this.BeginAnimation(Window.WidthProperty, widthAnim);
            this.BeginAnimation(Window.HeightProperty, heightAnim);
        }

        private async void TogglePlay_Click(object sender, RoutedEventArgs e) { try { await smtcManager?.GetCurrentSession()?.TryTogglePlayPauseAsync(); } catch { } }
        private async void Prev_Click(object sender, RoutedEventArgs e) { try { await smtcManager?.GetCurrentSession()?.TrySkipPreviousAsync(); } catch { } }
        private async void Next_Click(object sender, RoutedEventArgs e) { try { await smtcManager?.GetCurrentSession()?.TrySkipNextAsync(); } catch { } }
        private void CloseApp_Click(object sender, RoutedEventArgs e) => Application.Current.Shutdown();
        private void Window_MouseDown(object sender, MouseButtonEventArgs e) { if (e.LeftButton == MouseButtonState.Pressed) DragMove(); }
        private void StartAudioCapture() { capture = new WasapiLoopbackCapture(); capture.DataAvailable += (s, e) => { for (int i = 0; i < e.BytesRecorded / 4 && i < audioBuffer.Length; i++) audioBuffer[i] = BitConverter.ToSingle(e.Buffer, i * 4); }; capture.StartRecording(); }
        private void Window_SizeChanged(object sender, SizeChangedEventArgs e) => MasterClip.Rect = new Rect(0, 0, e.NewSize.Width, e.NewSize.Height);
        private async void Visualizer_Seek(object sender, MouseButtonEventArgs e) { 
            var s = smtcManager?.GetCurrentSession(); 
            if (s != null) {
                var t = s.GetTimelineProperties();
                if (t.EndTime.Ticks > 0)
                    await s.TryChangePlaybackPositionAsync((long)(t.EndTime.Ticks * (e.GetPosition(VisualizerCanvas).X / VisualizerCanvas.ActualWidth))); 
            }
        }
    }
}