# frozen_string_literal: true

require 'minitest/autorun'
require 'stringio'
require 'tmpdir'
require_relative '../lib/install'

class FontSizeTest < Minitest::Test
  def test_theme
    template = YAML.safe_load(File.read(File.expand_path('../lib/endfield.yaml', __dir__)))
    keys = %w[font_point label_font_point comment_font_point]
    assert_equal [16] * 3, template.fetch('endfield_dark_pingfang').values_at(*keys)
    [12, 16, 22].each do |size|
      files = Installer.new(nil).changes('mode' => '深色', 'font_size' => size)
      theme = YAML.safe_load(files.fetch('endfield.yaml'))
      assert_equal [size] * 3, theme.fetch('endfield_dark_pingfang').values_at(*keys)
    end
  end

  def test_saved_size
    Dir.mktmpdir do |home|
      dir = File.join(home, 'Library/Rime')
      backups = File.join(home, 'Library/Application Support/EndfieldIME/backups')
      FileUtils.mkdir_p(dir)
      installer = Installer.new('', home)
      capture_io do
        [16, 19].each do |size|
          settings = { 'font_size' => size, 'mode' => '浅色', 'font' => '苹方', 'layout' => '纵排' }
          Profile.new(dir, backups).apply(settings, installer.changes(settings)) { true }
          assert_equal size, Profile.new(dir, backups).settings['font_size']
          data = YAML.safe_load(File.read(File.join(dir, 'endfield.yaml')))
          assert_equal size, data.fetch('endfield_dark_pingfang')['font_point']
        end
      end
    end
  end

  def test_spacing_and_note
    rows = %w[1 2 3 4 5 6 u q].to_h { |id| [id, ['项目', '值']] }
    original = $stdout
    $stdout = StringIO.new
    $stdout.define_singleton_method(:winsize) { [24, 80] }
    Terminal.new.send(:draw, '', rows, 0, '', [], true, nil, [], false)
    frame = $stdout.string
    assert_equal %w[5 6 7 8 9 10 11 12 13 14 15], frame.scan(/\e\[(\d+);3H/).flatten[4, 11]
    assert_includes frame, Terminal::DIM + '   查看底部实时预览'
    assert_includes frame, Terminal::DIM + '   仅支持「雾凇拼音」'
  ensure
    $stdout = original
  end

  def edit(keys)
    original = [$stdin, $stdout]
    IO.pipe do |reader, writer|
      writer.write(keys)

      $stdin = reader
      reader.define_singleton_method(:raw) { |&block| block.call }
      $stdout = StringIO.new
      $stdout.define_singleton_method(:winsize) { [24, 80] }
      terminal = Terminal.new
      terminal.instance_variable_set(:@interactive, true)
      samples = []
      panel = Object.new
      panel.define_singleton_method(:syswrite) { |byte| samples << byte.ord }
      panel.define_singleton_method(:close) { samples << :closed }
      result = terminal.menu('', { '2' => ['调整字号', '16 pt'] }, main: true,
                             edit: (12..22).map { |n| "#{n} pt" }, position: 4,
                             preview: -> { panel })
      [result, samples]
    ensure
      $stdin, $stdout = original
    end
  end

  def test_limits_and_reset
    assert_equal [0, [16, 15, 14, 13, 12, :closed]], edit("\e[D" * 5 + "\r")
    assert_equal [10, [16, 17, 18, 19, 20, 21, 22, :closed]], edit("\e[C" * 7 + "\r")
    assert_equal [4, [16, 17, 16, :closed]], edit("\e[CR\r")
  end

  def test_cancel
    assert_equal [nil, [16, 17, :closed]], edit("\e[C\e")
  end
end
